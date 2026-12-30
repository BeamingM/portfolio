import { NextRequest, NextResponse } from "next/server";

const MAX_BODY_BYTES = 2048;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const RATE_LIMIT_MAX_BUCKETS = 1000;

const ALLOWED_TYPES = new Set([
  "email",
  "instagram",
  "twitter",
  "github",
  "phone",
  "link",
  "general",
]);

const ALLOWED_SURFACES = new Set([
  "about_page",
  "about_page_mailto",
  "site_footer",
  "site_footer_mailto",
  "atelier_drawer",
  "atelier_drawer_mailto",
  "command_palette",
  "general",
]);

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
};

const globalForRateLimit = globalThis as typeof globalThis & {
  __contactRevealRateBuckets?: Map<string, number[]>;
};

function getRateBuckets(): Map<string, number[]> {
  if (!globalForRateLimit.__contactRevealRateBuckets) {
    globalForRateLimit.__contactRevealRateBuckets = new Map<string, number[]>();
  }
  return globalForRateLimit.__contactRevealRateBuckets;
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

  if (buckets.size > RATE_LIMIT_MAX_BUCKETS) {
    for (const [key, timestamps] of buckets.entries()) {
      const alive = timestamps.filter((ts) => ts > cutoff);
      if (alive.length === 0) buckets.delete(key);
      else buckets.set(key, alive);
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
  if (!origin) return true;
  if (origin.toLowerCase() === "null") return false;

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

async function readBodyWithLimit(
  req: NextRequest,
  maxBytes: number
): Promise<{ ok: true; text: string } | { ok: false; status: number; error: string }> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return { ok: false, status: 413, error: "Payload too large" };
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
        return { ok: false, status: 413, error: "Payload too large" };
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

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    const mediaType = contentType.split(";")[0]?.trim().toLowerCase() || "";
    if (mediaType !== "application/json") {
      return NextResponse.json(
        { success: false, error: "Unsupported Content-Type" },
        { status: 415, headers: PRIVATE_HEADERS }
      );
    }

    if (!isSameOriginRequest(req)) {
      return NextResponse.json(
        { success: false, error: "Forbidden origin" },
        { status: 403, headers: PRIVATE_HEADERS }
      );
    }

    const rate = checkRateLimit(getClientIp(req));
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many requests" },
        {
          status: 429,
          headers: {
            "Retry-After": String(rate.retryAfterSec),
            ...PRIVATE_HEADERS,
          },
        }
      );
    }

    const readResult = await readBodyWithLimit(req, MAX_BODY_BYTES);
    if (!readResult.ok) {
      return NextResponse.json(
        { success: false, error: readResult.error },
        { status: readResult.status, headers: PRIVATE_HEADERS }
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(readResult.text);
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON payload" },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { success: false, error: "Invalid JSON payload" },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    const body = parsed as Record<string, unknown>;
    const rawType = body.type === undefined ? "email" : body.type;
    const rawSurface = body.surface === undefined ? "general" : body.surface;

    if (
      typeof rawType !== "string" ||
      rawType.length === 0 ||
      rawType.length > 24 ||
      !ALLOWED_TYPES.has(rawType)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid contact type" },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    if (
      typeof rawSurface !== "string" ||
      rawSurface.length === 0 ||
      rawSurface.length > 40 ||
      !ALLOWED_SURFACES.has(rawSurface)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid surface" },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    const country = req.headers.get("x-vercel-ip-country") || "unknown";
    const auditEntry = {
      event: "CONTACT_REVEAL",
      type: rawType,
      surface: rawSurface,
      country,
      timestamp: new Date().toISOString(),
    };

    // Structured non-PII audit log (omits client IP and city for PDPA hygiene)
    console.log("[VERCEL_AUDIT:CONTACT_REVEAL]", JSON.stringify(auditEntry));

    return NextResponse.json(
      { success: true, timestamp: auditEntry.timestamp },
      { headers: PRIVATE_HEADERS }
    );
  } catch (err) {
    const errName = err instanceof Error ? err.name : "UnknownError";
    console.error("[CONTACT_REVEAL_ERROR]", { name: errName });
    return NextResponse.json(
      { success: false },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}
