export const FESTIVAL_FRAMES = [
  { id: "christmas", label: "คริสต์มาส", title: "Christmas", paper: "#eee6d1", ink: "#30372c", accent: "#843b36", mark: "✳" },
  { id: "new-year", label: "ปีใหม่", title: "Midnight", paper: "#25223d", ink: "#f5e7c7", accent: "#d6ad65", mark: "✦" },
  { id: "lunar-new-year", label: "ตรุษจีน", title: "Lunar New Year", paper: "#9c282e", ink: "#fff1d0", accent: "#efba64", mark: "◈" },
  { id: "songkran", label: "สงกรานต์", title: "Songkran", paper: "#dceae3", ink: "#174648", accent: "#287a80", mark: "≈" },
  { id: "loy-krathong", label: "ลอยกระทง", title: "Loy Krathong", paper: "#202f3d", ink: "#f7e9cd", accent: "#efb66d", mark: "☾" },
] as const;

export type FestivalFrameId = (typeof FESTIVAL_FRAMES)[number]["id"];
type FestivalFrame = (typeof FESTIVAL_FRAMES)[number];

function line(ctx: CanvasRenderingContext2D, x: number, y: number, toX: number, toY: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(toX, toY);
  ctx.stroke();
}

function sprig(ctx: CanvasRenderingContext2D, x: number, y: number, direction: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction, 1);
  ctx.strokeStyle = "#546448";
  ctx.lineWidth = 3;
  line(ctx, 0, 22, 125, -29);
  for (let i = 0; i < 7; i++) {
    const dx = 12 + i * 15;
    const dy = 17 - i * 6;
    line(ctx, dx, dy, dx - 8, dy - 21);
    line(ctx, dx, dy, dx + 24, dy + 5);
  }
  ctx.fillStyle = "#a14239";
  for (const [dx, dy] of [[44, -15], [53, -19], [53, -9]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function fireworks(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    line(ctx, x + Math.cos(a) * radius * 0.30, y + Math.sin(a) * radius * 0.30,
      x + Math.cos(a) * radius, y + Math.sin(a) * radius);
  }
}

function waves(ctx: CanvasRenderingContext2D, x: number, y: number, count: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i < count; i++) {
    const start = x + i * 42;
    ctx.quadraticCurveTo(start + 10.5, y - 12, start + 21, y);
    ctx.quadraticCurveTo(start + 31.5, y + 12, start + 42, y);
  }
  ctx.stroke();
}

function drawOrnament(ctx: CanvasRenderingContext2D, frame: FestivalFrame) {
  ctx.strokeStyle = frame.accent;
  ctx.fillStyle = frame.accent;
  ctx.lineWidth = 2.5;

  switch (frame.id) {
    case "christmas":
      sprig(ctx, 110, 174, 1);
      sprig(ctx, 970, 174, -1);
      break;
    case "new-year":
      fireworks(ctx, 152, 147, 42);
      fireworks(ctx, 922, 156, 34);
      fireworks(ctx, 916, 103, 13);
      break;
    case "lunar-new-year":
      for (const x of [154, 926]) {
        line(ctx, x, 91, x, 113);
        ctx.beginPath();
        ctx.ellipse(x, 141, 31, 24, 0, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x, 141, 15, 24, 0, 0, 2 * Math.PI);
        ctx.stroke();
        line(ctx, x, 165, x, 188);
      }
      break;
    case "songkran":
      for (const x of [102, 852]) {
        waves(ctx, x, 145, 3);
        waves(ctx, x, 161, 3);
        waves(ctx, x, 177, 3);
      }
      break;
    case "loy-krathong":
      for (const x of [162, 918]) {
        ctx.beginPath();
        ctx.moveTo(x - 31, 160);
        ctx.quadraticCurveTo(x, 189, x + 31, 160);
        ctx.lineTo(x - 31, 160);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x, 145, 5, 10, 0, 0, 2 * Math.PI);
        ctx.fill();
        waves(ctx, x - 42, 186, 2);
      }
      break;
  }
}

export function drawFestivalFrame(
  ctx: CanvasRenderingContext2D,
  frame: FestivalFrame,
  scale: number,
  font: string,
  serif: string,
) {
  ctx.save();
  ctx.scale(scale, scale);
  drawOrnament(ctx, frame);
  ctx.fillStyle = frame.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `italic 68px ${serif}`;
  ctx.fillText(frame.title, 540, 139, 580);
  ctx.font = `500 23px ${font}`;
  ctx.fillText(frame.label, 540, 188);
  ctx.restore();
}
