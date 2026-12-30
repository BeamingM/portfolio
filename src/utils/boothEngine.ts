import { drawFestivalFrame, festivalHeight, FESTIVAL_FRAMES, type FestivalFrameId } from "./boothFestivals";
import type { BoothSession } from "./boothStore";

export type BoothUploadState = "uploading" | "uploaded" | "offline" | "failed";

export interface LocalBoothSession extends BoothSession {
  thumbnailDataUrl?: string;
}

export type BoothFilterId = "natural" | "warm" | "mono" | "flash";
export type BoothLayoutId = "three-frames" | "two-frames" | "boomerang";
export type PaperTheme = "paper" | "darkroom";

export interface BoothConfig {
  eventTitle: string;
  eventDate: string;
  filter: BoothFilterId;
  layout: BoothLayoutId;
  paperTheme: PaperTheme;
  festivalFrame?: FestivalFrameId;
  countdownSec: number;
  mirrorPreview: boolean;
  addYoursUrl: string;
  autoSaveLocal: boolean;
  qrOriginMode: "auto" | "chakarin.pics";
}

export interface FilterOption {
  id: BoothFilterId;
  labelTh: string;
  labelEn: string;
  descriptionTh: string;
}

export interface LayoutOption {
  id: BoothLayoutId;
  labelTh: string;
  labelEn: string;
  shotCount: number;
}

export const FILTER_OPTIONS: FilterOption[] = [
  {
    id: "natural",
    labelTh: "สีธรรมชาติ",
    labelEn: "Natural",
    descriptionTh: "ดึงเงาให้สว่างนุ่ม สีผิวตรงธรรมชาติ",
  },
  {
    id: "warm",
    labelTh: "โทนอุ่น",
    labelEn: "Warm",
    descriptionTh: "แสงอุ่นแบบฟิล์ม เหมาะกับงานกลางแจ้ง",
  },
  {
    id: "mono",
    labelTh: "ขาวดำ",
    labelEn: "Monochrome",
    descriptionTh: "ขาวดำคอนทราสต์ชัด รอดทุกสภาพแสง",
  },
  {
    id: "flash",
    labelTh: "แฟลชตรง",
    labelEn: "Flash",
    descriptionTh: "สีสดคมชัด ขอบภาพมืดเล็กน้อย",
  },
];

export const LAYOUT_OPTIONS: LayoutOption[] = [
  {
    id: "three-frames",
    labelTh: "3 รูปเรียง",
    labelEn: "3 Frames",
    shotCount: 3,
  },
  {
    id: "two-frames",
    labelTh: "2 รูปคู่",
    labelEn: "2 Frames",
    shotCount: 2,
  },
  {
    id: "boomerang",
    labelTh: "ภาพเคลื่อนไหว",
    labelEn: "Boomerang",
    shotCount: 5,
  },
];

export function formatDefaultEventDate(): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getDefaultBoothConfig(): BoothConfig {
  return {
    eventTitle: "Chakarin Studio",
    eventDate: formatDefaultEventDate(),
    filter: "natural",
    layout: "three-frames",
    paperTheme: "paper",
    countdownSec: 3,
    mirrorPreview: true,
    addYoursUrl: "",
    autoSaveLocal: false,
    qrOriginMode: "auto",
  };
}

export function captureVideoFrame(
  video: HTMLVideoElement,
  mirror: boolean
): HTMLCanvasElement {
  const w = video.videoWidth || 1280;
  const h = video.videoHeight || 720;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  if (mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, w, h);
  return canvas;
}

/**
 * Fallback test frame generator when no physical camera is attached (useful for local preview/testing).
 */
export function createSimulatedFrame(
  shotIndex: number,
  totalShots: number,
  eventTitle: string
): HTMLCanvasElement {
  const w = 1280;
  const h = 960;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const palettes = [
    ["#D8CFC2", "#A99F91", "#2A2622"],
    ["#C6CED2", "#8E99A2", "#1F262C"],
    ["#DDD4C8", "#B39B84", "#2B211A"],
    ["#CFD5CC", "#929D8E", "#1F261E"],
    ["#D7C9C6", "#A78A84", "#291E1D"],
  ];
  const [bgTop, bgBot, ink] = palettes[shotIndex % palettes.length];

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Minimal portrait silhouette shape so filters and crops are visually testable
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.42 + (shotIndex % 2 === 0 ? -12 : 12), 145, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.92, 310, 260, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = ink;
  ctx.font = "500 32px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${eventTitle || "Preview"} · ${shotIndex + 1} / ${totalShots}`, w / 2, h - 56);

  return canvas;
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

/**
 * Deterministic lightweight film grain PRNG (avoids Math.random overhead per pixel).
 */
function fastNoise(idx: number): number {
  let x = (idx + 1) * 0x45d9f3b;
  x = ((x >> 16) ^ x) * 0x45d9f3b;
  x = (x >> 16) ^ x;
  return ((x & 0xff) - 128) / 128;
}

export function applyContextFilter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  filter: BoothFilterId
): void {
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;
  const len = d.length;

  for (let i = 0; i < len; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    if (filter === "natural") {
      // Gentle shadow lift + clean midtone clarity
      const lum = (r + g + b) / 3;
      const lift = lum < 96 ? (96 - lum) * 0.14 : 0;
      r = clampByte(r + lift + 2);
      g = clampByte(g + lift + 1);
      b = clampByte(b + lift - 1);
    } else if (filter === "warm") {
      // Warm outdoor film tone with soft lifted blacks and light grain
      const grain = fastNoise(i) * 5;
      r = clampByte(r * 1.04 + 12 + grain);
      g = clampByte(g * 1.01 + 7 + grain);
      b = clampByte(b * 0.92 + 10 + grain);
    } else if (filter === "mono") {
      // High-contrast monochrome with fine silver-halide grain
      const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const normalized = y / 255;
      // Smooth S-curve
      const contrasted =
        normalized < 0.5
          ? 2 * normalized * normalized * 0.94 + normalized * 0.06
          : 1 - 2 * (1 - normalized) * (1 - normalized) * 0.94 - (1 - normalized) * 0.06;
      const grain = fastNoise(i) * 7;
      const v = clampByte(contrasted * 255 + grain);
      r = v;
      g = v;
      b = v;
    } else if (filter === "flash") {
      // Punchy contrast + vibrant color + gentle edge vignette
      const pxIdx = i >> 2;
      const x = pxIdx % width;
      const y = Math.floor(pxIdx / width);
      const dx = (x - width / 2) / (width / 2);
      const dy = (y - height / 2) / (height / 2);
      const distSq = dx * dx + dy * dy;
      const vig = 1 - Math.min(0.28, distSq * 0.14);

      const avg = (r + g + b) / 3;
      const sat = 1.14;
      r = avg + (r - avg) * sat;
      g = avg + (g - avg) * sat;
      b = avg + (b - avg) * sat;

      r = clampByte(((r - 128) * 1.12 + 128) * vig);
      g = clampByte(((g - 128) * 1.12 + 128) * vig);
      b = clampByte(((b - 128) * 1.12 + 128) * vig);
    }

    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }

  ctx.putImageData(imgData, 0, 0);
}

function drawCoverImage(
  targetCtx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  filter: BoothFilterId
): void {
  // Draw cropped image onto a temp canvas first so filter runs fast only on the target dimensions
  const slotCanvas = document.createElement("canvas");
  slotCanvas.width = Math.round(dw);
  slotCanvas.height = Math.round(dh);
  const slotCtx = slotCanvas.getContext("2d");
  if (!slotCtx) return;

  const sw = source.width;
  const sh = source.height;
  const targetRatio = dw / dh;
  const srcRatio = sw / sh;

  let cropW = sw;
  let cropH = sh;
  let cropX = 0;
  let cropY = 0;

  if (srcRatio > targetRatio) {
    cropW = sh * targetRatio;
    cropX = (sw - cropW) / 2;
  } else {
    cropH = sw / targetRatio;
    cropY = (sh - cropH) / 2;
  }

  slotCtx.drawImage(
    source,
    cropX,
    cropY,
    cropW,
    cropH,
    0,
    0,
    slotCanvas.width,
    slotCanvas.height
  );

  applyContextFilter(slotCtx, slotCanvas.width, slotCanvas.height, filter);
  targetCtx.drawImage(slotCanvas, dx, dy, dw, dh);
  slotCanvas.width = 0;
  slotCanvas.height = 0;
}

function resolveFonts(): { serif: string; sans: string } {
  if (typeof window === "undefined") {
    return {
      serif: "Georgia, serif",
      sans: "-apple-system, BlinkMacSystemFont, sans-serif",
    };
  }
  const style = getComputedStyle(document.body);
  const serifVar = style.getPropertyValue("--font-serif").trim();
  const sansVar = style.getPropertyValue("--font-anuphan").trim() || style.fontFamily;
  return {
    serif: serifVar ? `${serifVar}, Georgia, serif` : "Georgia, serif",
    sans: sansVar || "sans-serif",
  };
}

function hasThaiChars(text: string): boolean {
  return /[\u0E00-\u0E7F]/.test(text);
}

function renderCardToCanvas(
  frames: HTMLCanvasElement[],
  config: BoothConfig,
  width: number,
  height: number,
  singleBoomerangFrameIndex?: number
): HTMLCanvasElement {
  const scale = width / 1080;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const festival = FESTIVAL_FRAMES.find((frame) => frame.id === config.festivalFrame);
  if (festival) {
    canvas.height = Math.round(festivalHeight(festival.id) * scale);
    const { serif, sans } = resolveFonts();
    const single = config.layout === "boomerang";
    const sources = single ? [frames[singleBoomerangFrameIndex ?? Math.floor(frames.length / 2)]] : frames;
    drawFestivalFrame(ctx, festival, scale, serif, sans,
      config.eventTitle || "Chakarin Studio",
      config.eventDate || formatDefaultEventDate(),
      sources.length,
      (index, x, y, w, h) => {
        const source = sources[index];
        if (source) drawCoverImage(ctx, source, x, y, w, h, config.filter);
      },
    );
    return canvas;
  }

  const isDark = config.paperTheme === "darkroom";
  const bg = isDark ? "#141413" : "#F7F7F5";
  const ink = isDark ? "#F7F7F5" : "#161615";
  const muted = isDark ? "#9E9B93" : "#66625B";
  const hairline = isDark ? "#2A2A27" : "#DDD8CE";

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const px = Math.round(84 * scale);
  const topY = Math.round(216 * scale); // Clears top IG Story profile safe zone
  const frameW = Math.round(912 * scale);
  const gap = Math.round(28 * scale);

  if (config.layout === "three-frames") {
    const frameH = Math.round(390 * scale);
    for (let i = 0; i < 3; i++) {
      const src = frames[i] || frames[frames.length - 1];
      if (!src) continue;
      const y = topY + i * (frameH + gap);
      drawCoverImage(ctx, src, px, y, frameW, frameH, config.filter);
    }
  } else if (config.layout === "two-frames") {
    const topH = Math.round(698 * scale);
    const botH = Math.round(500 * scale);
    if (frames[0]) {
      drawCoverImage(ctx, frames[0], px, topY, frameW, topH, config.filter);
    }
    const second = frames[1] || frames[0];
    if (second) {
      drawCoverImage(ctx, second, px, topY + topH + gap, frameW, botH, config.filter);
    }
  } else {
    // Boomerang single 9:16 editorial window
    const idx = singleBoomerangFrameIndex ?? Math.floor(frames.length / 2);
    const src = frames[idx] || frames[0];
    const frameH = Math.round(1226 * scale);
    if (src) {
      drawCoverImage(ctx, src, px, topY, frameW, frameH, config.filter);
    }
  }

  // Editorial caption positioned directly below frames, keeping the bottom 360px clean
  const captionTop = Math.round(1474 * scale);
  ctx.strokeStyle = hairline;
  ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
  ctx.beginPath();
  ctx.moveTo(px, captionTop);
  ctx.lineTo(px + frameW, captionTop);
  ctx.stroke();

  const { serif, sans } = resolveFonts();
  const title = (config.eventTitle || "Chakarin Studio").trim();
  const dateText = (config.eventDate || formatDefaultEventDate()).trim();
  const titleIsThai = hasThaiChars(title);

  ctx.fillStyle = ink;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.font = titleIsThai
    ? `500 ${Math.round(30 * scale)}px ${sans}`
    : `italic 400 ${Math.round(34 * scale)}px ${serif}`;
  ctx.fillText(title, px, captionTop + Math.round(22 * scale), frameW * 0.68);

  ctx.fillStyle = muted;
  ctx.font = `400 ${Math.round(21 * scale)}px ${sans}`;
  ctx.fillText(dateText, px, captionTop + Math.round(68 * scale), frameW * 0.68);

  ctx.textAlign = "right";
  ctx.font = `400 ${Math.round(21 * scale)}px ${sans}`;
  ctx.fillText("chakarin.pics", px + frameW, captionTop + Math.round(28 * scale));

  return canvas;
}

function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

export function previewStoryCard(frames: HTMLCanvasElement[], config: BoothConfig): string {
  const canvas = renderCardToCanvas(frames, config, 270, 480);
  try {
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    releaseCanvas(canvas);
  }
}

export function createThumbnailDataUrl(
  sourceCanvas: HTMLCanvasElement,
  maxWidth = 240,
  maxHeight = 426
): string {
  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  if (srcW <= 0 || srcH <= 0) return "";
  const scale = Math.min(1, maxWidth / srcW, maxHeight / srcH);
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  const thumbCanvas = document.createElement("canvas");
  thumbCanvas.width = w;
  thumbCanvas.height = h;
  try {
    const ctx = thumbCanvas.getContext("2d");
    if (!ctx) return "";
    ctx.drawImage(sourceCanvas, 0, 0, srcW, srcH, 0, 0, w, h);
    return thumbCanvas.toDataURL("image/jpeg", 0.72);
  } finally {
    releaseCanvas(thumbCanvas);
  }
}

export interface RenderedStoryResult {
  dataUrl: string;
  thumbnailDataUrl?: string;
  boomerangFrames?: string[];
}

export async function renderStoryCard(
  frames: HTMLCanvasElement[],
  config: BoothConfig
): Promise<RenderedStoryResult> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness check errors
    }
  }

  const mainCanvas = renderCardToCanvas(frames, config, 1080, 1920);
  let dataUrl: string;
  let thumbnailDataUrl: string | undefined;
  try {
    dataUrl = mainCanvas.toDataURL("image/jpeg", 0.84);
    thumbnailDataUrl = createThumbnailDataUrl(mainCanvas) || undefined;
  } finally {
    releaseCanvas(mainCanvas);
  }

  if (config.layout === "boomerang" && frames.length > 1) {
    // Render 720x1280 frames (~75 KB each) so the full burst uploads quickly over 4G
    const boomerangFrames: string[] = [];
    for (let i = 0; i < frames.length; i++) {
      const frameCanvas = renderCardToCanvas(frames, config, 720, 1280, i);
      try {
        boomerangFrames.push(frameCanvas.toDataURL("image/jpeg", 0.78));
      } finally {
        releaseCanvas(frameCanvas);
      }
    }
    return { dataUrl, thumbnailDataUrl, boomerangFrames };
  }

  return { dataUrl, thumbnailDataUrl };
}

/**
 * Generates a playable ping-pong video Blob (MP4/WebM) from boomerang data URLs
 * on demand inside the browser for Instagram Story sharing.
 */
export async function renderBoomerangVideoBlob(
  frameDataUrls: string[]
): Promise<{ blob: Blob; ext: string } | null> {
  if (typeof document === "undefined" || frameDataUrls.length < 2) return null;

  const loaded = await Promise.all(
    frameDataUrls.map(
      (src) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = src;
        })
    )
  ).catch(() => null);

  if (!loaded || loaded.length === 0) return null;

  const width = loaded[0].naturalWidth || 720;
  const height = loaded[0].naturalHeight || 1280;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
    releaseCanvas(canvas);
    return null;
  }

  const mimeCandidates = [
    { mime: "video/mp4;codecs=avc1", ext: "mp4" },
    { mime: "video/mp4", ext: "mp4" },
    { mime: "video/webm;codecs=vp9", ext: "webm" },
    { mime: "video/webm", ext: "webm" },
  ];
  const chosen = mimeCandidates.find((c) => MediaRecorder.isTypeSupported(c.mime));
  if (!chosen) {
    releaseCanvas(canvas);
    return null;
  }

  const stream = canvas.captureStream(12);
  let recorder: MediaRecorder | null = null;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType: chosen.mime,
      videoBitsPerSecond: 2_000_000,
    });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    // Ping-pong sequence repeated twice (~2.4 seconds total)
    const forward = loaded.map((_, idx) => idx);
    const backward = forward.slice(1, -1).reverse();
    const cycle = [...forward, ...backward];
    const sequence = [...cycle, ...cycle];

    const stopped = new Promise<Blob>((resolve) => {
      recorder!.onstop = () => resolve(new Blob(chunks, { type: chosen.mime }));
    });

    recorder.start();
    for (const idx of sequence) {
      ctx.drawImage(loaded[idx], 0, 0, width, height);
      await new Promise((r) => setTimeout(r, 150));
    }
    recorder.stop();
    const blob = await stopped;
    if (blob.size === 0) return null;
    return { blob, ext: chosen.ext };
  } catch {
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // Ignore recorder stop error during cleanup
      }
    }
    return null;
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    releaseCanvas(canvas);
  }
}
