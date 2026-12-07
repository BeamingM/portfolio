import { renderBoomerangVideoBlob } from "@/utils/boothEngine";

export function generateClientCode(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export interface ShareStoryOptions {
  dataUrl: string;
  boomerangFrames?: string[];
  title?: string;
}

export async function shareOrDownloadStory({
  dataUrl,
  boomerangFrames,
  title,
}: ShareStoryOptions): Promise<"shared" | "downloaded" | "cancelled"> {
  let blob: Blob | null = null;
  let ext = "jpg";
  let mime = "image/jpeg";

  if (boomerangFrames && boomerangFrames.length > 1) {
    const video = await renderBoomerangVideoBlob(boomerangFrames);
    if (video) {
      blob = video.blob;
      ext = video.ext;
      mime = video.blob.type || "video/mp4";
    }
  }

  if (!blob) {
    const raster = /^data:image\/(jpeg|jpg|png|webp);base64,/i.exec(dataUrl);
    if (raster) {
      // Keep file preparation synchronous so mobile Web Share can use the tap.
      const format = raster[1].toLowerCase();
      ext = format === "jpeg" ? "jpg" : format;
      mime = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
      const bytes = Uint8Array.from(atob(dataUrl.slice(raster[0].length)), (char) =>
        char.charCodeAt(0)
      );
      blob = new Blob([bytes], { type: mime });
    } else {
      blob = await dataUrlToBlob(dataUrl);
    }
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
