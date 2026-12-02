import fs from "fs";
import path from "path";
import assert from "assert";

const root = process.cwd();
const RAW_EMAILS = ["hello@chakarin.pics", "contact.chakarin@gmail.com"];

console.log("==================================================================");
console.log("CHALLENGER 2 EMPIRICAL TEST SUITE: R3 PRIVACY & R4 VERIFICATION");
console.log("==================================================================\n");

let totalChecks = 0;
let passedChecks = 0;
let failedChecks = 0;

function check(title, fn) {
  totalChecks++;
  try {
    const res = fn();
    if (res && typeof res.then === "function") {
      throw new Error(`Check '${title}' returned a Promise in synchronous runner — must be synchronous.`);
    }
    console.log(`[PASS] ${title}`);
    passedChecks++;
  } catch (err) {
    console.error(`[FAIL] ${title}`);
    console.error(`       Error: ${err.message}`);
    failedChecks++;
  }
}

function walkDir(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  const items = fs.readdirSync(dir);
  for (const item of items) {
    if (item === "node_modules" || item === ".git") continue;
    const full = path.join(dir, item);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      walkDir(full, fileList);
    } else {
      fileList.push(full);
    }
  }
  return fileList;
}

// -------------------------------------------------------------
// Suite 1: Build Inspection & Email Privacy
// -------------------------------------------------------------
console.log("--- Suite 1: Build Inspection & Email Privacy ---");

check("Build output directory .next exists and has static chunks", () => {
  assert(fs.existsSync(path.join(root, ".next")), ".next directory must exist");
  assert(fs.existsSync(path.join(root, ".next/static/chunks")), ".next/static/chunks must exist");
  const chunks = fs.readdirSync(path.join(root, ".next/static/chunks"));
  assert(chunks.length > 0, "There must be static chunks generated");
});

check("Scan .next/static/chunks/ for occurrences of plain text contact emails (hello@chakarin.pics / legacy gmail)", () => {
  const chunks = walkDir(path.join(root, ".next/static/chunks"));
  const leakedChunks = [];
  for (const chunk of chunks) {
    const content = fs.readFileSync(chunk, "utf-8");
    if (RAW_EMAILS.some((e) => content.includes(e))) {
      leakedChunks.push(path.relative(root, chunk));
    }
  }
  // REQUIREMENT R3: Raw email must NOT leak into client static bundles
  assert.strictEqual(
    leakedChunks.length,
    0,
    `Plain text email found in client chunks: ${leakedChunks.join(", ")}`
  );
});

check("Scan static HTML export (.next/server/app/**/*.html) for raw email", () => {
  const serverFiles = walkDir(path.join(root, ".next/server/app"));
  const htmlFiles = serverFiles.filter((f) => f.endsWith(".html"));
  const leakedHtml = [];
  for (const f of htmlFiles) {
    const content = fs.readFileSync(f, "utf-8");
    if (RAW_EMAILS.some((e) => content.includes(e))) {
      leakedHtml.push(path.relative(root, f));
    }
  }
  assert.strictEqual(
    leakedHtml.length,
    0,
    `Plain text email found in static HTML export: ${leakedHtml.join(", ")}`
  );
});

check("Scan React Server Component (RSC) payloads (.next/server/app/**/*.rsc) for raw email", () => {
  const serverFiles = walkDir(path.join(root, ".next/server/app"));
  const rscFiles = serverFiles.filter((f) => f.endsWith(".rsc"));
  const leakedRsc = [];
  for (const f of rscFiles) {
    const content = fs.readFileSync(f, "utf-8");
    if (RAW_EMAILS.some((e) => content.includes(e))) {
      leakedRsc.push(path.relative(root, f));
    }
  }
  assert.strictEqual(
    leakedRsc.length,
    0,
    `Plain text email found in RSC payloads: ${leakedRsc.join(", ")}`
  );
});

// -------------------------------------------------------------
// Suite 2: Invariants Inspection
// -------------------------------------------------------------
console.log("\n--- Suite 2: System Invariants Inspection ---");

const { galleryItems, siteProfile } = await import(path.join(root, "src/config/gallery.ts"));

const BANNED_GEAR_SLOP_REGEX =
  /Sony|α7|a7\s*III|FE\s*28-70|28-70mm|Full-Frame|24\.2\s*MP|Equipment\s*&\s*Specs|อุปกรณ์ถ่ายภาพ|อุปกรณ์และระบบกล้อง|ระบบกล้องหลัก|Camera System|ชุดเลนส์ประจำตัว|Optics|ข้อมูลกล้อง|ค่ากล้อง|Optical Telemetry/i;

check("Zero Camera/Gear Slop invariant: 0 camera brand, lens model, or equipment strings across src/ and DESIGN.md", () => {
  const srcFiles = walkDir(path.join(root, "src"));
  const targets = [...srcFiles, path.join(root, "DESIGN.md")];
  const violations = [];
  for (const file of targets) {
    if (!fs.existsSync(file)) continue;
    const content = fs.readFileSync(file, "utf-8");
    const m = content.match(BANNED_GEAR_SLOP_REGEX);
    if (m) {
      violations.push(`${path.relative(root, file)} ("${m[0]}")`);
    }
  }
  assert.strictEqual(
    violations.length,
    0,
    `Found banned camera/gear slop in: ${violations.join(", ")}`
  );
});

check("Catalog invariant: strictly 54 plates (18/18/18) with zero camera/lens hardware fields and no siteProfile.gear", () => {
  assert.strictEqual(galleryItems.length, 54, "Catalog count must be 54");
  const counts = { personal: 0, "tu-photo": 0, psctu: 0 };
  for (const item of galleryItems) {
    counts[item.sectionId] = (counts[item.sectionId] || 0) + 1;
    assert.strictEqual(
      item.specs.camera,
      undefined,
      `Item ${item.id} must not define specs.camera`
    );
    assert.strictEqual(
      item.specs.lens,
      undefined,
      `Item ${item.id} must not define specs.lens`
    );
  }
  assert.strictEqual(counts.personal, 18, "personal must have 18 plates");
  assert.strictEqual(counts["tu-photo"], 18, "tu-photo must have 18 plates");
  assert.strictEqual(counts.psctu, 18, "psctu must have 18 plates");
  assert.strictEqual(siteProfile.gear, undefined, "siteProfile.gear must be undefined");
});

check("v3 Native <dialog>, Thai-First Typography & WebKit GPU safety invariants", () => {
  const layoutCode = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf-8");
  assert(
    layoutCode.includes("Anuphan") &&
      layoutCode.includes("Schibsted_Grotesk") &&
      layoutCode.includes("Instrument_Serif") &&
      !layoutCode.includes("Noto_Serif_Thai"),
    "layout.tsx must load Thai-first editorial fonts"
  );
  assert(!/\bInter\b|\bNewsreader\b/.test(layoutCode), "layout.tsx must not load legacy Inter/Newsreader");

  const cssCode = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf-8");
  assert(!cssCode.includes("mix-blend-mode"), "globals.css must have 0 mix-blend-mode");
  assert(cssCode.includes("--t-duration-fast: 250ms") && cssCode.includes("--t-ease-smooth-out"), "globals.css must include transitions.dev motion tokens");

  const cardCode = fs.readFileSync(path.join(root, "src/components/InteractivePrintCard.tsx"), "utf-8");
  assert(cardCode.includes("rounded-none") && cardCode.includes("plate-edge"), "Plates must use 0px corners with .plate-edge");
  assert(!/will-?change/i.test(cardCode), "Gallery plates must have 0 will-change");

  const modalCode = fs.readFileSync(path.join(root, "src/components/PhotoModal.tsx"), "utf-8");
  const drawerCode = fs.readFileSync(path.join(root, "src/components/AtelierDrawer.tsx"), "utf-8");
  assert(modalCode.includes('closedby="any"') && drawerCode.includes('closedby="any"'), "Both modals must use native <dialog closedby='any'>");
  assert(modalCode.includes('data-loupe-rail="true"') && modalCode.includes('data-loupe-sheet="true"') && modalCode.includes('data-loupe-scrubber="true"'), "PhotoModal must expose Split Rail, Mobile Sheet, and Tick Scrubber");
});

check("Thai name invariant: strictly 'จักริน ลิ้มป์อุดม' with 'ป์' across src/", () => {
  const srcFiles = walkDir(path.join(root, "src"));
  const corruptMatches = [];
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, "utf-8");
    if (content.includes("จักริน")) {
      // Check for missing ป์
      if (content.includes("ลิ้มอุดม") && !content.includes("ลิ้มป์อุดม")) {
        corruptMatches.push(path.relative(root, file));
      }
    }
  }
  assert.strictEqual(
    corruptMatches.length,
    0,
    `Found corrupted Thai name (missing ป์) in: ${corruptMatches.join(", ")}`
  );
});

check("Tagline invariant: strictly 'Photographer based in Bangkok'", () => {
  const filesToCheck = [
    "src/context/LanguageContext.tsx",
    "src/app/layout.tsx",
    "src/app/about/AboutClient.tsx",
    "src/config/gallery.ts",
  ];
  for (const rel of filesToCheck) {
    const full = path.join(root, rel);
    assert(fs.existsSync(full), `${rel} must exist`);
    const content = fs.readFileSync(full, "utf-8");
    assert(
      content.includes("Photographer based in Bangkok"),
      `${rel} must contain invariant 'Photographer based in Bangkok'`
    );
  }
});

check("Secret date / birthday invariant: never displayed in UI", () => {
  const overlayPath = path.join(root, "src/components/CountdownOverlay.tsx");
  assert(fs.existsSync(overlayPath), "CountdownOverlay.tsx must exist");
  const overlayCode = fs.readFileSync(overlayPath, "utf-8");

  // Verify that the UI labels do NOT include "วันเกิด", "Birthday", or raw date strings
  // In the JSX return block:
  const jsxStartIndex = overlayCode.indexOf("return (");
  assert(jsxStartIndex > 0, "JSX return statement must exist");
  const jsxBlock = overlayCode.substring(jsxStartIndex);

  assert(!jsxBlock.includes("วันเกิด"), "UI must NOT display 'วันเกิด'");
  assert(!jsxBlock.includes("Birthday"), "UI must NOT display 'Birthday'");
  assert(!jsxBlock.includes("22 October"), "UI must NOT display '22 October'");
  assert(!jsxBlock.includes("2026-10-22"), "UI must NOT display '2026-10-22'");
  assert(!jsxBlock.includes("20:15"), "UI must NOT display '20:15'");
  assert(jsxBlock.includes("Coming Soon"), "UI must show generic 'Coming Soon'");
});

// -------------------------------------------------------------
// Suite 3: Caching & Security Configuration
// -------------------------------------------------------------
console.log("\n--- Suite 3: Caching & Security Configuration ---");

check("vercel.json headers: Security headers configured", () => {
  const vPath = path.join(root, "vercel.json");
  assert(fs.existsSync(vPath), "vercel.json must exist");
  const cfg = JSON.parse(fs.readFileSync(vPath, "utf-8"));
  const globalHeader = cfg.headers.find((h) => h.source === "/(.*)");
  assert(globalHeader, "Global header rule /(.*) must exist");

  const headerKeys = globalHeader.headers.reduce((acc, h) => {
    acc[h.key] = h.value;
    return acc;
  }, {});

  assert.strictEqual(headerKeys["X-Content-Type-Options"], "nosniff");
  assert.strictEqual(headerKeys["X-Frame-Options"], "DENY");
  assert.strictEqual(headerKeys["X-XSS-Protection"], "1; mode=block");
  assert.strictEqual(headerKeys["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert(headerKeys["Permissions-Policy"].includes("camera=()"));
});

check("vercel.json headers: /photos/(.*) immutable 1-year cache configured", () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf-8"));
  const photoHeader = cfg.headers.find((h) => h.source === "/photos/(.*)");
  assert(photoHeader, "Photo cache header rule /photos/(.*) must exist");
  const cc = photoHeader.headers.find((h) => h.key === "Cache-Control");
  assert(cc, "Cache-Control header must exist for /photos/(.*)");
  assert.strictEqual(cc.value, "public, max-age=31536000, immutable");
});

check("next.config.ts: images unoptimized set to true", () => {
  const code = fs.readFileSync(path.join(root, "next.config.ts"), "utf-8");
  assert(/unoptimized:\s*true/.test(code), "next.config.ts must set images.unoptimized: true");
});

// -------------------------------------------------------------
// Summary
// -------------------------------------------------------------
console.log("\n==================================================================");
console.log(`TOTAL CHECKS: ${totalChecks}`);
console.log(`PASSED: ${passedChecks}`);
console.log(`FAILED: ${failedChecks}`);
console.log("==================================================================");

if (failedChecks > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
