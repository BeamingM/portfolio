import { NextRequest, NextResponse } from "next/server";
import {
  BoothSession,
  createBoothCode,
  saveBoothSession,
} from "@/utils/boothStore";

const MAX_PAYLOAD_BYTES = 3_800_000;
const RASTER_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,/i;

const ALLOWED_INSTAGRAM_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
  "ig.me",
]);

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

export async function POST(req: NextRequest) {
  try {
    const rawText = await req.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Payload exceeds safe size limit" },
        { status: 413 }
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { ok: false, error: "Invalid JSON payload" },
        { status: 400 }
      );
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { ok: false, error: "Invalid JSON payload" },
        { status: 400 }
      );
    }

    const body = parsed as Partial<BoothSession>;

    if (
      typeof body.imageDataUrl !== "string" ||
      !RASTER_DATA_URL_REGEX.test(body.imageDataUrl)
    ) {
      return NextResponse.json(
        { ok: false, error: "Invalid imageDataUrl" },
        { status: 400 }
      );
    }

    let boomerangFrames: string[] | undefined;
    if (body.boomerangFrames !== undefined) {
      if (
        !Array.isArray(body.boomerangFrames) ||
        !body.boomerangFrames.every(
          (f): f is string => typeof f === "string" && RASTER_DATA_URL_REGEX.test(f)
        )
      ) {
        return NextResponse.json(
          { ok: false, error: "Invalid boomerangFrames" },
          { status: 400 }
        );
      }
      if (body.boomerangFrames.length > 0) {
        boomerangFrames = body.boomerangFrames.slice(0, 8);
      }
    }

    const now = Date.now();
    const addYoursRaw = typeof body.addYoursUrl === "string" ? body.addYoursUrl.trim() : "";
    const addYoursUrl = addYoursRaw && isSafeInstagramUrl(addYoursRaw) ? addYoursRaw : undefined;

    const content: Omit<BoothSession, "code"> = {
      imageDataUrl: body.imageDataUrl,
      boomerangFrames,
      eventTitle:
        typeof body.eventTitle === "string" && body.eventTitle.trim()
          ? body.eventTitle.trim().slice(0, 80)
          : "Chakarin Studio",
      eventDate:
        typeof body.eventDate === "string" && body.eventDate.trim()
          ? body.eventDate.trim().slice(0, 40)
          : "",
      filter: typeof body.filter === "string" ? body.filter.trim().slice(0, 80) || undefined : undefined,
      addYoursUrl,
      createdAt: now,
    };

    const nonce = typeof body.code === "string" ? body.code.slice(0, 64) : "";
    const code = createBoothCode(JSON.stringify({ nonce, ...content }));
    await saveBoothSession({ code, ...content });

    return NextResponse.json({
      ok: true,
      code,
    });
  } catch (err) {
    console.error("[BOOTH_POST_ERROR]", err);
    return NextResponse.json(
      { ok: false, error: "Unable to store photo session" },
      { status: 500 }
    );
  }
}
