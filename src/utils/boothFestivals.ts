export const FESTIVAL_FRAMES = [
  { id: "christmas", label: "คริสต์มาส", paper: "#27392f", ink: "#f6ead3", accent: "#dca38e", mark: "✳" },
  { id: "new-year", label: "ปีใหม่", paper: "#282542", ink: "#f8ebce", accent: "#e2bd74", mark: "✦" },
  { id: "lunar-new-year", label: "ตรุษจีน", paper: "#702d32", ink: "#fff0d4", accent: "#edc477", mark: "◈" },
  { id: "songkran", label: "สงกรานต์", paper: "#deebe2", ink: "#233c35", accent: "#487565", mark: "≈" },
  { id: "loy-krathong", label: "ลอยกระทง", paper: "#2d394a", ink: "#fff0cb", accent: "#e8b477", mark: "☾" },
] as const;

export type FestivalFrameId = (typeof FESTIVAL_FRAMES)[number]["id"];

export function drawFestivalFrame(
  ctx: CanvasRenderingContext2D,
  frame: (typeof FESTIVAL_FRAMES)[number],
  scale: number,
  font: string
) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.strokeStyle = frame.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 188, 972, 1400);
  ctx.globalAlpha = 0.45;
  ctx.strokeRect(44, 178, 992, 1420);
  ctx.globalAlpha = 1;

  ctx.fillStyle = frame.ink;
  ctx.font = `500 38px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(frame.label, 540, 167);

  ctx.fillStyle = frame.accent;
  ctx.font = "38px Georgia, serif";
  for (const x of [105, 975]) {
    ctx.fillText(frame.mark, x, 167);
    ctx.fillText(frame.mark, x, 1617);
  }
  ctx.restore();
}
