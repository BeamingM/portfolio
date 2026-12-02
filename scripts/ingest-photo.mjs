#!/usr/bin/env node
/**
 * Automated Photo Ingest CLI for chakarin.pics
 * Resizes to max 2400px, optimizes JPEG (q=84), strips EXIF metadata,
 * and prints a ready-to-paste PhotoItem snippet for src/config/gallery.ts.
 */

import { execFileSync } from "node:child_process";
import { existsSync, statSync, copyFileSync } from "node:fs";
import path from "node:path";

const USAGE = `
Usage:
  npm run ingest -- <source-image> --id <photo-id> --section <personal|tu-photo|psctu> --series "<Series>" --location "<Location>" [--year 2026] [--dry-run]

Example:
  npm run ingest -- "/Volumes/CHAKARIN L/Export/IMG_001.jpg" --id personal-bkk-01 --section personal --series "Bangkok Transit" --location "Bangkok" --year 2026
`.trim();

function parseArgs(argv) {
  const args = argv.slice(2);
  if (args.includes("--help") || args.includes("-h") || args.length === 0) {
    console.log(USAGE);
    process.exit(0);
  }

  const opts = { dryRun: false, year: new Date().getFullYear() };
  let source = null;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const val = args[++i];
      if (!val) throw new Error(`Missing value for --${key}`);
      opts[key] = key === "year" ? Number(val) : val;
    } else if (!source) {
      source = arg;
    }
  }

  const required = ["id", "section", "series", "location"];
  for (const key of required) {
    if (!opts[key]) throw new Error(`Missing required flag --${key}`);
  }
  if (!["personal", "tu-photo", "psctu"].includes(opts.section)) {
    throw new Error(`Invalid --section "${opts.section}". Use: personal | tu-photo | psctu`);
  }
  if (!source || !existsSync(source)) {
    throw new Error(`Source image not found: ${source ?? "(none)"}`);
  }

  return { source, ...opts };
}

function getDimensions(filePath) {
  const out = execFileSync("sips", ["-g", "pixelWidth", "-g", "pixelHeight", filePath], {
    encoding: "utf8",
  });
  const width = Number(out.match(/pixelWidth:\s*(\d+)/)?.[1] ?? 0);
  const height = Number(out.match(/pixelHeight:\s*(\d+)/)?.[1] ?? 0);
  return { width, height };
}

function main() {
  const { source, id, section, series, location, year, dryRun } = parseArgs(process.argv);
  const dest = path.resolve(process.cwd(), "public/photos", `${id}.jpg`);

  if (dryRun) {
    console.log(`[dry-run] Would ingest ${source} -> ${dest}`);
    process.exit(0);
  }

  copyFileSync(source, dest);
  execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "84", "-Z", "2400", dest, "--out", dest], {
    stdio: "ignore",
  });

  try {
    execFileSync("exiftool", ["-all=", "-overwrite_original", dest], { stdio: "ignore" });
  } catch {
    console.warn("Warning: exiftool not found; EXIF stripping skipped.");
  }

  const { width, height } = getDimensions(dest);
  const sizeKb = (statSync(dest).size / 1024).toFixed(1);
  const orientation = width >= height ? "landscape" : "portrait";

  console.log(`\n✓ Saved ${dest} (${width}x${height}, ${sizeKb} KB, ${orientation})\n`);
  console.log("Paste into src/config/gallery.ts:\n");
  console.log(`  {
    id: "${id}",
    sectionId: "${section}",
    src: "/photos/${id}.jpg",
    series: "${series}",
    orientation: "${orientation}",
    specs: {
      location: "${location}",
      year: ${year},
    },
  },`);
}

main();
