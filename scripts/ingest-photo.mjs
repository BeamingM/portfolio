#!/usr/bin/env node
/**
 * Automated Photo Ingest CLI for chakarin.pics
 * Resizes to max 2400px, optimizes JPEG (q=84), strips EXIF metadata,
 * enforces the 1.5 MB size cap, writes atomically, and prints a complete
 * valid PhotoItem snippet for src/config/gallery.ts.
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";

const ID_REGEX = /^[a-z0-9-]+$/i;
const MAX_FILE_BYTES = 1.5 * 1024 * 1024;
const PROJECT_FOLDERS = {
  personal: "Personal Projects 2026",
  "tu-photo": "TU PHOTO 2026",
  psctu: "PSC.TU",
};

const USAGE = `
Usage:
  npm run ingest -- <source-image> --id <photo-id> --section <personal|tu-photo|psctu> --series "<Series>" --location "<Location>" [--year 2026] [--overwrite] [--allow-exif] [--dry-run]

Example:
  npm run ingest -- "/Volumes/CHAKARIN L/Export/IMG_001.jpg" --id personal-bkk-01 --section personal --series "Bangkok Transit" --location "Bangkok, Thailand" --year 2026
`.trim();

function parseArgs(argv) {
  const args = argv.slice(2);
  if (args.includes("--help") || args.includes("-h") || args.length === 0) {
    console.log(USAGE);
    process.exit(0);
  }

  const opts = {
    dryRun: false,
    allowExif: false,
    overwrite: false,
    year: new Date().getFullYear(),
  };
  let source = null;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--allow-exif") {
      opts.allowExif = true;
    } else if (arg === "--overwrite") {
      opts.overwrite = true;
    } else if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const val = args[++i];
      if (!val || val.startsWith("--")) {
        throw new Error(`Missing value for --${key}`);
      }
      opts[key] = key === "year" ? Number(val) : val;
    } else if (!source) {
      source = arg;
    } else {
      throw new Error(`Unexpected positional argument: ${arg}`);
    }
  }

  const required = ["id", "section", "series", "location"];
  for (const key of required) {
    if (!opts[key] || typeof opts[key] !== "string" || !opts[key].trim()) {
      throw new Error(`Missing required flag --${key}`);
    }
  }
  opts.id = opts.id.trim();
  opts.series = opts.series.trim();
  opts.location = opts.location.trim();

  if (!ID_REGEX.test(opts.id)) {
    throw new Error(
      `Invalid --id "${opts.id}". Only ASCII letters, digits, and hyphens (/^[a-z0-9-]+$/i) are allowed.`
    );
  }
  if (!Object.hasOwn(PROJECT_FOLDERS, opts.section)) {
    throw new Error(
      `Invalid --section "${opts.section}". Use: personal | tu-photo | psctu`
    );
  }
  if (!Number.isInteger(opts.year) || opts.year < 1900 || opts.year > 2100) {
    throw new Error(`Invalid --year "${opts.year}". Expected a 4-digit year.`);
  }
  if (!source || !existsSync(source) || !statSync(source).isFile()) {
    throw new Error(`Source image file not found: ${source ?? "(none)"}`);
  }

  return { source, ...opts };
}

function hasExiftool() {
  try {
    execFileSync("exiftool", ["-ver"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function getDimensions(filePath) {
  const out = execFileSync("sips", ["-g", "pixelWidth", "-g", "pixelHeight", filePath], {
    encoding: "utf8",
  });
  const width = Number(out.match(/pixelWidth:\s*(\d+)/)?.[1] ?? 0);
  const height = Number(out.match(/pixelHeight:\s*(\d+)/)?.[1] ?? 0);
  if (width <= 0 || height <= 0) {
    throw new Error(`Could not determine image dimensions for ${filePath}`);
  }
  return { width, height };
}

function removeIfExists(filePath) {
  try {
    if (existsSync(filePath)) unlinkSync(filePath);
  } catch {
    // Best-effort temp cleanup
  }
}

function main() {
  const { source, id, section, series, location, year, dryRun, allowExif, overwrite } =
    parseArgs(process.argv);

  const photosDir = path.resolve(process.cwd(), "public/photos");
  const dest = path.resolve(photosDir, `${id}.jpg`);
  if (!dest.startsWith(`${photosDir}${path.sep}`)) {
    throw new Error(`Resolved destination escapes public/photos/: ${dest}`);
  }

  if (existsSync(dest) && !overwrite) {
    throw new Error(
      `Destination already exists: ${dest}. Pass --overwrite to replace it explicitly.`
    );
  }

  const exiftoolAvailable = hasExiftool();
  if (!exiftoolAvailable && !allowExif) {
    throw new Error(
      "exiftool is required to strip EXIF/GPS metadata before publishing. Install exiftool or pass --allow-exif explicitly."
    );
  }

  if (dryRun) {
    console.log(
      `[dry-run] Would ingest ${source} -> ${dest} (exifStrip=${exiftoolAvailable ? "yes" : "skipped"})`
    );
    process.exit(0);
  }

  mkdirSync(photosDir, { recursive: true });
  const tmpDest = path.join(photosDir, `.${id}.${process.pid}.${Date.now()}.tmp.jpg`);

  try {
    execFileSync(
      "sips",
      ["-s", "format", "jpeg", "-s", "formatOptions", "84", "-Z", "2400", source, "--out", tmpDest],
      { stdio: "ignore" }
    );

    if (exiftoolAvailable) {
      execFileSync("exiftool", ["-all=", "-overwrite_original", tmpDest], {
        stdio: "ignore",
      });
    } else {
      console.warn("Warning: --allow-exif set and exiftool not found; EXIF stripping skipped.");
    }

    const sizeBytes = statSync(tmpDest).size;
    if (sizeBytes > MAX_FILE_BYTES) {
      throw new Error(
        `Processed image exceeds 1.5 MB cap (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB > 1.50 MB). Reduce quality or dimensions before ingesting.`
      );
    }

    const { width, height } = getDimensions(tmpDest);
    const orientation = width >= height ? "landscape" : "portrait";
    const sizeKb = (sizeBytes / 1024).toFixed(1);
    const shootDate = `${year}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;

    renameSync(tmpDest, dest);

    const snippet = {
      id,
      src: `/photos/${id}.jpg`,
      alt: "TODO: Describe what is visible in the frame",
      title: "TODO: English frame title",
      titleTh: "TODO: ชื่อภาพภาษาไทย",
      subtitle: "TODO: One-line editorial note",
      series,
      section,
      sectionId: section,
      projectFolder: PROJECT_FOLDERS[section],
      category: "Documentary",
      width,
      height,
      orientation,
      specs: {
        aperture: "f/4",
        shutter: "1/125s",
        iso: 100,
        location,
        year,
        shootDate,
      },
    };

    console.log(`\n✓ Saved ${dest} (${width}x${height}, ${sizeKb} KB, ${orientation})\n`);
    console.log("Paste into src/config/gallery.ts (replace TODO fields and exposure values):\n");
    console.log(`${JSON.stringify(snippet, null, 2).replace(/^/gm, "  ")},`);
  } catch (err) {
    removeIfExists(tmpDest);
    throw err;
  }
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
