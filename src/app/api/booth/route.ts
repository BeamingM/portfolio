import { NextRequest, NextResponse } from "next/server";
import {
  BoothSession,
  createBoothCode,
  saveBoothSession,
} from "@/utils/boothStore";

const MAX_PAYLOAD_BYTES = 3_800_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const RATE_LIMIT_MAX_BUCKETS = 1000;
const CLIENT_TIMESTAMP_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const CLIENT_TIMESTAMP_MAX_FUTURE_MS = 5 * 60 * 1000;

const RASTER_DATA_URL_REGEX =
  /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/i;
const CLIENT_NONCE_REGEX = /^[a-f0-9]{1,64}$/i;

const ALLOWED_INSTAGRAM_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
  "ig.me",
]);

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive, noimageindex",
  "Referrer-Policy": "no-referrer",
};

const globalForRateLimit = globalThis as typeof globalThis & {
  __boothPostRateBuckets?: Map<string, number[]>;
};

function getRateBuckets(): Map<string, number[]> {
  if (!globalForRateLimit.__boothPostRateBuckets) {
    globalForRateLimit.__boothPostRateBuckets = new Map<string, number[]>();
  }
  return globalForRateLimit.__boothPostRateBuckets;
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return req.headers.get("x-real-ip")?.trim().slice(0, 64) || "unknown";
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const buckets = getRateBuckets();
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;

  const existing = buckets.get(ip);
  const recent = existing ? existing.filter((ts) => ts > cutoff) : [];

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    buckets.set(ip, recent);
    const retryAfterSec = Math.max(
      1,
      Math.ceil((recent[0] + RATE_LIMIT_WINDOW_MS - now) / 1000)
    );
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  buckets.delete(ip);
  buckets.set(ip, recent);

  // Bounded cleanup to avoid unbounded memory growth under churn
  if (buckets.size > RATE_LIMIT_MAX_BUCKETS) {
    for (const [key, timestamps] of buckets.entries()) {
      const alive = timestamps.filter((ts) => ts > cutoff);
      if (alive.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, alive);
      }
    }
    while (buckets.size > RATE_LIMIT_MAX_BUCKETS) {
      const oldestKey = buckets.keys().next().value;
      if (!oldestKey) break;
      buckets.delete(oldestKey);
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

function isSameOriginRequest(req: NextRequest): boolean {
  const secFetchSite = req.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite.toLowerCase() === "cross-site") {
    return false;
  }

  const origin = req.headers.get("origin");
  if (!origin) {
    return true;
  }

  if (origin.toLowerCase() === "null") {
    return false;
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }
  if (parsedOrigin.protocol !== "https:" && parsedOrigin.protocol !== "http:") {
    return false;
  }

  const allowedHosts = new Set<string>();
  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (forwardedHost) allowedHosts.add(forwardedHost.toLowerCase());
  const hostHeader = req.headers.get("host")?.trim();
  if (hostHeader) allowedHosts.add(hostHeader.toLowerCase());
  if (req.nextUrl.host) allowedHosts.add(req.nextUrl.host.toLowerCase());

  return allowedHosts.has(parsedOrigin.host.toLowerCase());
}

function normalizeRasterDataUrl(value: string): string | null {
  const match = RASTER_DATA_URL_REGEX.exec(value);
  if (!match) return null;
  const rawFormat = match[1].toLowerCase();
  const format = rawFormat === "jpg" ? "jpeg" : rawFormat;
  const base64 = match[2];
  if (base64.length === 0 || base64.length % 4 !== 0) return null;
  return `data:image/${format};base64,${base64}`;
}

function isSafeInstagramUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.port && parsed.port !== "443") return false;
    return ALLOWED_INSTAGRAM_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

async function readBodyWithLimit(
  req: NextRequest,
  maxBytes: number
): Promise<{ ok: true; text: string } | { ok: false; status: number; error: string }> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return { ok: false, status: 413, error: "Payload exceeds safe size limit" };
    }
  }

  if (!req.body) {
    return { ok: false, status: 400, error: "Invalid JSON payload" };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413, error: "Payload exceeds safe size limit" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: "Unable to read request body" };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return { ok: true, text: new TextDecoder("utf-8").decode(combined) };
}

function methodNotAllowed() {
  return NextResponse.json(
    { ok: false, error: "Method not allowed" },
    {
      status: 405,
      headers: {
        Allow: "POST",
        ...PRIVATE_HEADERS,
      },
    }
  );
}

export async function GET() {
  return methodNotAllowed();
}

export async function HEAD() {
  return methodNotAllowed();
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    const mediaType = contentType.split(";")[0]?.trim().toLowerCase() || "";
    if (mediaType !== "application/json") {
      return NextResponse.json(
        { ok: false, error: "Unsupported Content-Type; expected application/json" },
        { status: 415, headers: PRIVATE_HEADERS }
      );
    }

    if (!isSameOriginRequest(req)) {
      return NextResponse.json(
        { ok: false, error: "Cross-origin requests are not allowed" },
        { status: 403, headers: PRIVATE_HEADERS }
      );
    }

    const rate = checkRateLimit(getClientIp(req));
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: "Too many uploads, please retry shortly" },
        {
          status: 429,
          headers: {
            "Retry-After": String(rate.retryAfterSec),
            ...PRIVATE_HEADERS,
          },
        }
      );
    }

    const readResult = await readBodyWithLimit(req, MAX_PAYLOAD_BYTES);
    if (!readResult.ok) {
      return NextResponse.json(
        { ok: false, error: readResult.error },
        { status: readResult.status, headers: PRIVATE_HEADERS }
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(readResult.text);
    } catch {
      return NextResponse.json(
        { ok: false, error: "Invalid JSON payload" },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { ok: false, error: "Invalid JSON payload" },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    const body = parsed as Partial<BoothSession>;

    const imageDataUrl =
      typeof body.imageDataUrl === "string"
        ? normalizeRasterDataUrl(body.imageDataUrl)
        : null;
    if (!imageDataUrl) {
      return NextResponse.json(
        { ok: false, error: "Invalid imageDataUrl" },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    let boomerangFrames: string[] | undefined;
    if (body.boomerangFrames !== undefined) {
      if (
        !Array.isArray(body.boomerangFrames) ||
        body.boomerangFrames.length > 8
      ) {
        return NextResponse.json(
          { ok: false, error: "Invalid boomerangFrames" },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }

      const normalizedFrames: string[] = [];
      for (const frame of body.boomerangFrames) {
        if (typeof frame !== "string") {
          return NextResponse.json(
            { ok: false, error: "Invalid boomerangFrames" },
            { status: 400, headers: PRIVATE_HEADERS }
          );
        }
        const normalized = normalizeRasterDataUrl(frame);
        if (!normalized) {
          return NextResponse.json(
            { ok: false, error: "Invalid boomerangFrames" },
            { status: 400, headers: PRIVATE_HEADERS }
          );
        }
        normalizedFrames.push(normalized);
      }

      if (normalizedFrames.length > 0) {
        boomerangFrames = normalizedFrames;
      }
    }

    const now = Date.now();
    const clientTimestamp =
      typeof body.createdAt === "number" &&
      Number.isFinite(body.createdAt) &&
      body.createdAt >= now - CLIENT_TIMESTAMP_MAX_AGE_MS &&
      body.createdAt <= now + CLIENT_TIMESTAMP_MAX_FUTURE_MS
        ? Math.trunc(body.createdAt)
        : null;

    const addYoursRaw =
      typeof body.addYoursUrl === "string" ? body.addYoursUrl.trim() : "";
    const addYoursUrl =
      addYoursRaw && isSafeInstagramUrl(addYoursRaw) ? addYoursRaw : undefined;

    const stableContent = {
      imageDataUrl,
      boomerangFrames,
      eventTitle:
        typeof body.eventTitle === "string" && body.eventTitle.trim()
          ? body.eventTitle.trim().slice(0, 80)
          : "Chakarin Studio",
      eventDate:
        typeof body.eventDate === "string" && body.eventDate.trim()
          ? body.eventDate.trim().slice(0, 40)
          : "",
      filter:
        typeof body.filter === "string"
          ? body.filter.trim().slice(0, 80) || undefined
          : undefined,
      addYoursUrl,
    };

    const nonce =
      typeof body.code === "string" && CLIENT_NONCE_REGEX.test(body.code.trim())
        ? body.code.trim().toLowerCase()
        : "";

    const content: Omit<BoothSession, "code"> = {
      ...stableContent,
      createdAt: clientTimestamp ?? now,
    };

    // Exclude server fallback timestamp from idempotency hash so 4G retries converge.
    const code = createBoothCode(
      JSON.stringify({ nonce, clientTimestamp, ...stableContent })
    );
    await saveBoothSession({ code, ...content });

    return NextResponse.json(
      {
        ok: true,
        code,
      },
      { headers: PRIVATE_HEADERS }
    );
  } catch (err) {
    const errName = err instanceof Error ? err.name : "UnknownError";
    const errCode =
      err && typeof err === "object" && "code" in err && typeof err.code === "string"
        ? err.code
        : undefined;
    console.error("[BOOTH_POST_ERROR]", { name: errName, code: errCode });
    return NextResponse.json(
      { ok: false, error: "Unable to store photo session" },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}
