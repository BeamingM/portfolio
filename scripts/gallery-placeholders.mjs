import { readdir, readFile, writeFile } from "node:fs/promises";
import { encode, decode } from "blurhash";
import sharp from "sharp";

// Precompute tiny WebPs so the first HTML paint needs neither JS nor a fetch.
const output = "src/config/gallery-placeholders.json";
const placeholders = {};
for (const file of (await readdir("public/photos")).sort()) {
  if (!/\.(jpe?g|webp|png|avif)$/i.test(file)) continue;
  const src = "/photos/" + file;
  const { data, info } = await sharp("public" + src)
    .rotate()
    .resize(64, 64, { fit: "inside" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const landscape = info.width >= info.height;
  const hash = encode(new Uint8ClampedArray(data), info.width, info.height,
    landscape ? 4 : 3, landscape ? 3 : 4);
  const pixels = decode(hash, 16, 16);
  const webp = await sharp(Buffer.from(pixels), {
    raw: { width: 16, height: 16, channels: 4 },
  }).webp({ quality: 65 }).toBuffer();
  placeholders[src] = "data:image/webp;base64," + webp.toString("base64");
}

const json = JSON.stringify(placeholders, null, 2) + "\n";
if (json !== await readFile(output, "utf8").catch(() => null)) {
  await writeFile(output, json);
}
