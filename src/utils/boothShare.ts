import { renderBoomerangVideoBlob } from "@/utils/boothEngine";

const RASTER_DATA_URL_REGEX =
  /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/i;

export function generateClientCode(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

function decodeRasterDataUrl(dataUrl: string): { blob: Blob; ext: string; mime: string } {
  const match = RASTER_DATA_URL_REGEX.exec(dataUrl);
  if (!match) {
    throw new Error("Invalid image data URL");
  }
  const format = match[1].toLowerCase();
  const ext = format === "jpeg" || format === "jpg" ? "jpg" : format;
  const mime = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
  const base64 = match[2];
  if (base64.length === 0 || base64.length % 4 !== 0) {
    throw new Error("Invalid image base64 payload");
  }

  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    throw new Error("Failed to decode image base64 payload");
  }
  if (binary.length === 0) {
    throw new Error("Decoded image payload is empty");
  }

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  if (blob.size === 0) {
    throw new Error("Image blob is empty");
  }
  return { blob, ext, mime };
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return decodeRasterDataUrl(dataUrl).blob;
}

export interface ShareStoryOptions {
  dataUrl: string;
  boomerangFrames?: string[];
  preRenderedVideo?: { blob: Blob; ext: string } | null;
  title?: string;
}

export async function shareOrDownloadStory({
  dataUrl,
  boomerangFrames,
  preRenderedVideo,
  title,
}: ShareStoryOptions): Promise<"shared" | "downloaded" | "cancelled"> {
  let blob: Blob | null = null;
  let ext = "jpg";
  let mime = "image/jpeg";

  if (preRenderedVideo && preRenderedVideo.blob.size > 0) {
    blob = preRenderedVideo.blob;
    ext = preRenderedVideo.ext;
    mime = preRenderedVideo.blob.type || "video/mp4";
  } else if (boomerangFrames && boomerangFrames.length > 1) {
    const video = await renderBoomerangVideoBlob(boomerangFrames);
    if (video && video.blob.size > 0) {
      blob = video.blob;
      ext = video.ext;
      mime = video.blob.type || "video/mp4";
    }
  }

  if (!blob) {
    // Synchronous decode avoids CSP connect-src fetch(data:) blocks and preserves iOS user gesture.
    const decoded = decodeRasterDataUrl(dataUrl);
    blob = decoded.blob;
    ext = decoded.ext;
    mime = decoded.mime;
  }

  if (blob.size === 0) {
    throw new Error("Nothing to share");
  }

  const filename = `chakarin-studio.${ext}`;
  const file = new File([blob], filename, { type: mime });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: title || "Chakarin Studio",
      });
      return "shared";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return "cancelled";
      }
      // Fall back to direct file download if Web Share rejects
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}
