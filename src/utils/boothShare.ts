import { renderBoomerangVideoBlob } from "@/utils/boothEngine";

export function generateClientCode(length = 4): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  let code = "";
  for (let i = 0; i < length; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export interface ShareStoryOptions {
  dataUrl: string;
  boomerangFrames?: string[];
  code: string;
  title?: string;
}

export async function shareOrDownloadStory({
  dataUrl,
  boomerangFrames,
  code,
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
    blob = await dataUrlToBlob(dataUrl);
  }

  const filename = `chakarin-${code}.${ext}`;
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
