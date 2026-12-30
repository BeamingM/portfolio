import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

export interface BoothSession {
  code: string;
  imageDataUrl: string;
  boomerangFrames?: string[];
  eventTitle: string;
  eventDate: string;
  filter?: string;
  addYoursUrl?: string;
  createdAt: number;
}

const MAX_RING_SESSIONS = 60;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const CACHE_DIR = "/tmp/chakarin-booth-cache";
const RESOLVED_CACHE_DIR = path.resolve(CACHE_DIR);
const LOCAL_CODE_REGEX = /^[a-f0-9]{32}$/;
const VALID_CACHE_FILE_REGEX = /^[a-f0-9]{32}\.json$/;

function getSessionFilePath(normalizedCode: string): string {
  if (!LOCAL_CODE_REGEX.test(normalizedCode)) {
    throw new Error("Invalid booth session code");
  }
  const resolved = path.resolve(RESOLVED_CACHE_DIR, `${normalizedCode}.json`);
  if (!resolved.startsWith(`${RESOLVED_CACHE_DIR}${path.sep}`)) {
    throw new Error("Invalid booth session path");
  }
  return resolved;
}

type RingStore = Map<string, BoothSession>;

const globalWithRing = globalThis as typeof globalThis & {
  __boothRingBuffer?: RingStore;
};

function getMemoryRing(): RingStore {
  if (!globalWithRing.__boothRingBuffer) {
    globalWithRing.__boothRingBuffer = new Map<string, BoothSession>();
  }
  return globalWithRing.__boothRingBuffer;
}

function ensureCacheDir(): boolean {
  try {
    if (!existsSync(CACHE_DIR)) {
      mkdirSync(CACHE_DIR, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}

function getRedisConfig(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
  if (!url || !token) return null;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid Booth KV REST URL");
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    throw new Error("Invalid Booth KV REST URL");
  }
  return { url: url.replace(/\/+$/, ""), token };
}

function isSameSessionPayload(a: BoothSession, b: BoothSession): boolean {
  return (
    a.code === b.code &&
    a.imageDataUrl === b.imageDataUrl &&
    JSON.stringify(a.boomerangFrames ?? null) === JSON.stringify(b.boomerangFrames ?? null) &&
    a.eventTitle === b.eventTitle &&
    a.eventDate === b.eventDate &&
    (a.filter ?? null) === (b.filter ?? null) &&
    (a.addYoursUrl ?? null) === (b.addYoursUrl ?? null)
  );
}

function pruneLocalStore(): void {
  const ring = getMemoryRing();
  const now = Date.now();

  for (const [key, session] of ring.entries()) {
    if (now - session.createdAt > SESSION_TTL_MS) {
      ring.delete(key);
      if (LOCAL_CODE_REGEX.test(key)) {
        try {
          unlinkSync(getSessionFilePath(key));
        } catch {
          // Ignore missing file
        }
      }
    }
  }

  // Enforce bounded ring buffer size in memory
  while (ring.size > MAX_RING_SESSIONS) {
    const oldestKey = ring.keys().next().value;
    if (!oldestKey) break;
    ring.delete(oldestKey);
    if (LOCAL_CODE_REGEX.test(oldestKey)) {
      try {
        unlinkSync(getSessionFilePath(oldestKey));
      } catch {
        // Ignore missing file
      }
    }
  }

  // Also prune /tmp cache directory if files accumulated across reloads
  if (ensureCacheDir()) {
    try {
      const files = readdirSync(CACHE_DIR)
        .filter((f) => VALID_CACHE_FILE_REGEX.test(f))
        .map((f) => {
          const full = path.resolve(RESOLVED_CACHE_DIR, f);
          try {
            const parsed = JSON.parse(readFileSync(full, "utf8")) as BoothSession;
            return { file: f, full, createdAt: parsed.createdAt || 0 };
          } catch {
            return { file: f, full, createdAt: 0 };
          }
        });

      const valid: typeof files = [];
      for (const item of files) {
        if (now - item.createdAt > SESSION_TTL_MS || item.createdAt === 0) {
          try {
            unlinkSync(item.full);
          } catch {
            // Ignore unlink errors
          }
        } else {
          valid.push(item);
        }
      }

      if (valid.length > MAX_RING_SESSIONS) {
        valid.sort((a, b) => a.createdAt - b.createdAt);
        const overflow = valid.length - MAX_RING_SESSIONS;
        for (let i = 0; i < overflow; i++) {
          try {
            unlinkSync(valid[i].full);
          } catch {
            // Ignore unlink errors
          }
        }
      }
    } catch {
      // Ignore /tmp prune failure
    }
  }
}

function signBoothCode(code: string): string {
  const secret = process.env.BOOTH_UPLOAD_KEY;
  if (!secret) throw new Error("Missing booth upload key");
  return code + createHmac("sha256", secret).update("guest:" + code).digest("hex").slice(0, 32);
}

export function isValidBoothCode(code: string): boolean {
  if (!process.env.BOOTH_BLOB_CONTAINER_URL) return LOCAL_CODE_REGEX.test(code);
  if (!/^[a-f0-9]{64}$/.test(code) || !process.env.BOOTH_UPLOAD_KEY) return false;
  const signed = signBoothCode(code.slice(0, 32));
  return timingSafeEqual(Buffer.from(signed), Buffer.from(code));
}

export function createBoothCode(sessionContent: string): string {
  const secret = process.env.BOOTH_UPLOAD_KEY;
  if (!process.env.BOOTH_BLOB_CONTAINER_URL) return randomBytes(16).toString("hex");
  if (!secret) throw new Error("Missing booth upload key");

  // Bind cloud retries to the complete upload without signing a caller-chosen code.
  const code = createHmac("sha256", secret).update("upload:" + sessionContent).digest("hex").slice(0, 32);
  return signBoothCode(code);
}

function boothBlobUrl(code: string): URL | null {
  const container = process.env.BOOTH_BLOB_CONTAINER_URL;
  if (!container) return null;
  const url = new URL(container);
  if (url.protocol !== "https:" || !url.hostname.endsWith(".blob.core.windows.net")) {
    throw new Error("Invalid Booth Blob Storage endpoint");
  }
  url.pathname = url.pathname.replace(/\/+$/, "") + "/" + code + ".json";
  return url;
}

async function readBoothBlob(url: URL): Promise<BoothSession | null> {
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Booth Blob Storage read failed");
  return (await response.json()) as BoothSession;
}

export async function saveBoothSession(session: BoothSession): Promise<void> {
  const entry = session;
  const normalizedCode = entry.code;
  if (!isValidBoothCode(normalizedCode)) {
    throw new Error("Invalid booth session code");
  }

  const blobUrl = boothBlobUrl(normalizedCode);
  if (blobUrl) {
    const body = JSON.stringify(entry);
    const response = await fetch(blobUrl, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "If-None-Match": "*",
        "x-ms-blob-type": "BlockBlob",
        "x-ms-blob-cache-control": "private, no-store",
      },
      body,
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return;
    if (response.status === 412 || response.status === 409) {
      const existing = await readBoothBlob(blobUrl);
      if (existing && isSameSessionPayload(existing, entry)) return;
    }
    throw new Error("Booth Blob Storage write failed");
  }

  // 1. Always cache in bounded local ring buffer (/tmp + memory)
  const ring = getMemoryRing();
  if (ring.has(normalizedCode)) {
    ring.delete(normalizedCode);
  }
  ring.set(normalizedCode, entry);

  if (ensureCacheDir()) {
    const targetPath = getSessionFilePath(normalizedCode);
    const tempPath = path.resolve(
      RESOLVED_CACHE_DIR,
      `.${normalizedCode}.${process.pid}.${randomInt(1_000_000)}.tmp`
    );
    try {
      writeFileSync(tempPath, JSON.stringify(entry), "utf8");
      renameSync(tempPath, targetPath);
    } catch {
      try {
        unlinkSync(tempPath);
      } catch {
        // Ignore temp cleanup error
      }
      // /tmp fallback failure is non-fatal when memory ring succeeds
    }
  }
  pruneLocalStore();

  // 2. If Upstash Redis / Vercel KV is configured, persist with auto-expiring TTL
  const redis = getRedisConfig();
  if (redis) {
    const ttlSeconds = Math.floor(SESSION_TTL_MS / 1000);
    const res = await fetch(
      `${redis.url}/set/${encodeURIComponent(`booth:${normalizedCode}`)}?EX=${ttlSeconds}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redis.token}`,
          "Content-Type": "text/plain",
        },
        body: JSON.stringify(entry),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) {
      throw new Error("Booth KV write failed");
    }
  }
}

export async function getBoothSession(normalizedCode: string): Promise<BoothSession | null> {
  if (!isValidBoothCode(normalizedCode)) return null;

  const now = Date.now();
  const blobUrl = boothBlobUrl(normalizedCode);
  if (blobUrl) {
    const session = await readBoothBlob(blobUrl);
    return session && session.code === normalizedCode && now - session.createdAt <= SESSION_TTL_MS
      ? session
      : null;
  }

  const ring = getMemoryRing();

  const memHit = ring.get(normalizedCode);
  if (memHit) {
    if (now - memHit.createdAt <= SESSION_TTL_MS) {
      return memHit;
    }
    ring.delete(normalizedCode);
  }

  // Check /tmp file cache on current node instance
  const filePath = getSessionFilePath(normalizedCode);
  if (existsSync(filePath)) {
    try {
      const parsed = JSON.parse(readFileSync(filePath, "utf8")) as BoothSession;
      if (parsed.code === normalizedCode && now - parsed.createdAt <= SESSION_TTL_MS) {
        ring.set(normalizedCode, parsed);
        return parsed;
      }
      unlinkSync(filePath);
    } catch {
      // Ignore corrupt cache file
    }
  }

  // Check optional Upstash Redis / Vercel KV
  const redis = getRedisConfig();
  if (redis) {
    const res = await fetch(
      `${redis.url}/get/${encodeURIComponent(`booth:${normalizedCode}`)}`,
      {
        headers: { Authorization: `Bearer ${redis.token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) {
      throw new Error("Booth KV read failed");
    }
    const payload = (await res.json()) as { result?: string | null };
    if (payload.result) {
      const parsed = JSON.parse(payload.result) as BoothSession;
      if (parsed.code === normalizedCode && now - parsed.createdAt <= SESSION_TTL_MS) {
        ring.set(normalizedCode, parsed);
        return parsed;
      }
    }
  }

  return null;
}
