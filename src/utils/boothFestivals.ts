export const FESTIVAL_FRAMES = [
  { id: "christmas", label: "คริสต์มาส", title: "Christmas", paper: "#eee6d1", ink: "#30372c", accent: "#843b36", mark: "✳" },
  { id: "new-year", label: "ปีใหม่", title: "Midnight", paper: "#25223d", ink: "#f5e7c7", accent: "#d6ad65", mark: "✦" },
  { id: "lunar-new-year", label: "ตรุษจีน", title: "Lunar New Year", paper: "#9c282e", ink: "#fff1d0", accent: "#efba64", mark: "◈" },
  { id: "songkran", label: "สงกรานต์", title: "Songkran", paper: "#dceae3", ink: "#174648", accent: "#287a80", mark: "≈" },
  { id: "loy-krathong", label: "ลอยกระทง", title: "Loy Krathong", paper: "#202f3d", ink: "#f7e9cd", accent: "#efb66d", mark: "☾" },
] as const;

export type FestivalFrameId = (typeof FESTIVAL_FRAMES)[number]["id"];
type FestivalFrame = (typeof FESTIVAL_FRAMES)[number];

type Slot = readonly [x: number, y: number, width: number, height: number, rotation?: number];

const PRINTS: Record<FestivalFrameId, {
  height: number;
  slots: readonly Slot[];
  solo: Slot;
  title: readonly [number, number];
}> = {
  christmas: { height: 1080, slots: [[290, 120, 680, 570, 0.055], [75, 430, 420, 350, -0.12], [536, 638, 410, 300, 0.075]], solo: [135, 180, 810, 660], title: [74, 102] },
  "new-year": { height: 1350, slots: [[94, 205, 892, 560], [94, 790, 432, 390], [554, 790, 432, 390]], solo: [94, 205, 892, 975], title: [94, 155] },
  "lunar-new-year": { height: 1350, slots: [[154, 215, 772, 780]], solo: [154, 215, 772, 780], title: [154, 156] },
  songkran: { height: 720, slots: [[58, 138, 605, 470], [680, 138, 342, 225], [680, 383, 342, 225]], solo: [58, 138, 964, 470], title: [58, 101] },
  "loy-krathong": { height: 1080, slots: [[76, 245, 591, 667], [693, 245, 310, 321], [693, 591, 310, 321]], solo: [140, 245, 800, 667], title: [76, 174] },
};

export function festivalHeight(id?: FestivalFrameId): number {
  return id && PRINTS[id]?.height || 1920;
}

export function drawFestivalFrame(
  ctx: CanvasRenderingContext2D,
  frame: FestivalFrame,
  scale: number,
  serif: string,
  sans: string,
  title: string,
  date: string,
  count: number,
  drawPhoto: (index: number, x: number, y: number, width: number, height: number) => void,
) {
  const print = PRINTS[frame.id];
  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillStyle = frame.paper;
  ctx.fillRect(0, 0, 1080, print.height);

  ctx.strokeStyle = frame.accent;
  ctx.fillStyle = frame.accent;
  ctx.lineWidth = 3;
  if (frame.id === "christmas") {
    for (let x = 10; x < 1080; x += 38) ctx.fillRect(x, 0, 15, 1080);
    ctx.fillStyle = frame.paper;
    ctx.fillRect(32, 27, 1016, 1026);
  } else if (frame.id === "songkran") {
    ctx.lineWidth = 10;
    for (const y of [70, 92, 114]) {
      ctx.beginPath();
      ctx.moveTo(765, y);
      for (let x = 765; x < 1000; x += 44) {
        ctx.quadraticCurveTo(x + 11, y - 11, x + 22, y);
        ctx.quadraticCurveTo(x + 33, y + 11, x + 44, y);
      }
      ctx.stroke();
    }
  } else if (frame.id === "lunar-new-year") {
    ctx.strokeRect(47, 47, 986, 1256);
    ctx.strokeRect(62, 62, 956, 1226);
    for (const x of [120, 960]) {
      ctx.beginPath();
      ctx.ellipse(x, 1110, 30, 48, 0, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.fillRect(x - 2, 1158, 4, 40);
    }
  } else {
    for (const [x, y, radius] of [[872, 101, 21], [948, 147, 13], [990, 70, 9]]) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  const pairs: Partial<Record<FestivalFrameId, readonly Slot[]>> = {
    "new-year": [[94, 205, 892, 470], [94, 700, 892, 480]],
    songkran: [[58, 138, 605, 470], [680, 138, 342, 470]],
    "loy-krathong": [[76, 245, 591, 667], [693, 245, 310, 667]],
  };
  const slots = count === 1 ? [print.solo] : (count === 2 && pairs[frame.id]) || print.slots.slice(0, count);
  slots.forEach(([x, y, w, h, rotation = 0], index) => {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(rotation);
    if (frame.id === "christmas") {
      ctx.fillStyle = "#fbf5e7";
      ctx.fillRect(-w / 2 - 14, -h / 2 - 14, w + 28, h + 48);
    }
    drawPhoto(index, -w / 2, -h / 2, w, h);
    ctx.restore();
  });

  ctx.fillStyle = frame.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `italic 78px ${serif}`;
  ctx.fillText(frame.title, ...print.title, 720);
  ctx.font = `500 27px ${sans}`;
  const footer = print.height - (frame.id === "lunar-new-year" ? 82 : 43);
  ctx.fillText(title, 76, footer, 650);
  ctx.textAlign = "right";
  ctx.fillText(date, 1004, footer, 250);
  ctx.restore();
}
