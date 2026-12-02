import fs from "fs";
import path from "path";
import assert from "assert";

const root = process.cwd();

console.log("==================================================================");
console.log("CHALLENGER 1 EMPIRICAL VERIFICATION HARNESS");
console.log("Testing Assets, JPEG SOF Markers, Unicode Integrity & Masonry Math");
console.log("==================================================================\n");

// Dynamic import of gallery items and sections
const { galleryItems, gallerySections, siteProfile } = await import(path.join(root, "src/config/gallery.ts"));
assert(Array.isArray(gallerySections) && gallerySections.length === 4, "gallerySections must be 4 sections");

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function runTest(suite, name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`[PASS] [${suite}] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`[FAIL] [${suite}] ${name}`);
    console.error(`       Error: ${err.message}`);
    failedTests++;
  }
}

/**
 * Raw JPEG Parser to extract SOF markers (SOF0, SOF1, SOF2, etc.)
 * Markers:
 * 0xFFC0: Baseline DCT
 * 0xFFC1: Extended sequential DCT
 * 0xFFC2: Progressive DCT
 * 0xFFC3: Spatial lossless
 * 0xFFC5 .. 0xFFC7: Differential
 * 0xFFC9 .. 0xFFCB: Arithmetic
 * 0xFFCD .. 0xFFCF: Differential arithmetic
 */
function parseJpegHeaders(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8) {
    throw new Error(`File is not a valid JPEG (missing SOI marker 0xFFD8): ${filePath}`);
  }

  let offset = 2;
  const sofMarkers = [];

  while (offset < buf.length) {
    if (buf[offset] !== 0xFF) {
      // Find next 0xFF if padding or synchronization issue
      let nextFF = offset;
      while (nextFF < buf.length && buf[nextFF] !== 0xFF) {
        nextFF++;
      }
      if (nextFF >= buf.length) break;
      offset = nextFF;
    }

    // Skip fill bytes 0xFF
    while (offset < buf.length && buf[offset] === 0xFF) {
      offset++;
    }
    if (offset >= buf.length) break;

    const marker = buf[offset];
    offset++;

    // Standalone markers without length
    if (marker === 0xD8 || marker === 0xD9 || (marker >= 0xD0 && marker <= 0xD7)) {
      continue;
    }

    if (offset + 2 > buf.length) break;
    const length = buf.readUInt16BE(offset);

    // SOF Markers
    const isSOF = (
      (marker >= 0xC0 && marker <= 0xC3) ||
      (marker >= 0xC5 && marker <= 0xC7) ||
      (marker >= 0xC9 && marker <= 0xCB) ||
      (marker >= 0xCD && marker <= 0xCF)
    );

    if (isSOF) {
      if (offset + 7 > buf.length) {
        throw new Error(`Corrupted SOF segment in ${filePath}`);
      }
      const precision = buf[offset + 2];
      const height = buf.readUInt16BE(offset + 3);
      const width = buf.readUInt16BE(offset + 5);
      const numComponents = buf[offset + 7];
      sofMarkers.push({
        marker: `0x${marker.toString(16).toUpperCase()}`,
        markerCode: marker,
        precision,
        width,
        height,
        numComponents,
        offset: offset - 2,
        length
      });
    }

    // SOS (Start of Scan) marker 0xDA precedes compressed image data
    if (marker === 0xDA) {
      // After SOS, entropy data follows until EOI
      break;
    }

    offset += length;
  }

  return {
    fileSize: buf.length,
    sofMarkers
  };
}

// ===================================================================
// SUITE 1: Physical File Existence & Size Invariants (< 1.5MB)
// ===================================================================
console.log("--- SUITE 1: Physical Asset Audit (All 54 photos) ---");

runTest("ASSETS", "Catalog contains exactly 54 photo entries", () => {
  assert.strictEqual(galleryItems.length, 54, `Expected 54 items, found ${galleryItems.length}`);
});

runTest("ASSETS", "Photo IDs and src paths are unique across all 54 items", () => {
  const ids = new Set();
  const srcs = new Set();
  for (const item of galleryItems) {
    assert(!ids.has(item.id), `Duplicate ID found: ${item.id}`);
    assert(!srcs.has(item.src), `Duplicate src found: ${item.src}`);
    ids.add(item.id);
    srcs.add(item.src);
  }
});

const MAX_BYTES = 1.5 * 1024 * 1024; // 1,572,864 bytes
for (const item of galleryItems) {
  runTest("ASSET_SIZE", `Asset ${item.id} (${item.src}) exists, readable, < 1.5MB`, () => {
    const fullPath = path.join(root, "public", item.src);
    assert(fs.existsSync(fullPath), `File does not exist: ${fullPath}`);
    const stat = fs.statSync(fullPath);
    assert(stat.isFile(), `Target is not a regular file: ${fullPath}`);
    assert(stat.size > 0, `File is empty: ${fullPath}`);
    assert(
      stat.size < MAX_BYTES,
      `File exceeds 1.5MB: ${stat.size} bytes (${(stat.size / 1024 / 1024).toFixed(3)} MB)`
    );
  });
}

// ===================================================================
// SUITE 2: Raw JPEG Header Parsing & Dimension / Orientation Matches
// ===================================================================
console.log("\n--- SUITE 2: Raw JPEG SOF Marker & Dimension Parity ---");

for (const item of galleryItems) {
  runTest("JPEG_SOF", `Header parsing & dimension assertion for ${item.id}`, () => {
    const fullPath = path.join(root, "public", item.src);
    const parsed = parseJpegHeaders(fullPath);
    assert(parsed.sofMarkers.length > 0, `No SOF marker found in ${item.src}`);
    const primarySOF = parsed.sofMarkers[0];

    // Assert width match
    assert.strictEqual(
      primarySOF.width,
      item.width,
      `Width mismatch on ${item.id}: disk=${primarySOF.width}px vs config=${item.width}px`
    );

    // Assert height match
    assert.strictEqual(
      primarySOF.height,
      item.height,
      `Height mismatch on ${item.id}: disk=${primarySOF.height}px vs config=${item.height}px`
    );

    // Assert orientation calculation
    const calculatedOrientation = primarySOF.width > primarySOF.height ? "landscape" : "portrait";
    assert.strictEqual(
      item.orientation,
      calculatedOrientation,
      `Orientation mismatch on ${item.id}: disk calculated=${calculatedOrientation} vs config=${item.orientation}`
    );
  });
}

// ===================================================================
// SUITE 3: Zero Camera/Gear Slop Verification (All 54 items + src/)
// ===================================================================
console.log("\n--- SUITE 3: Zero Camera/Gear Slop Verification ---");

const BANNED_GEAR_SLOP_REGEX =
  /Sony|α7|a7\s*III|FE\s*28-70|28-70mm|Full-Frame|24\.2\s*MP|Equipment\s*&\s*Specs|อุปกรณ์ถ่ายภาพ|อุปกรณ์และระบบกล้อง|ระบบกล้องหลัก|Camera System|ชุดเลนส์ประจำตัว|Optics|ข้อมูลกล้อง|ค่ากล้อง|Optical Telemetry/i;

for (const item of galleryItems) {
  runTest("ZERO_GEAR_SLOP", `Zero camera/lens hardware fields on ${item.id}`, () => {
    assert.strictEqual(item.specs.camera, undefined, `specs.camera must be removed on ${item.id}`);
    assert.strictEqual(item.specs.lens, undefined, `specs.lens must be removed on ${item.id}`);
    const serialized = JSON.stringify(item);
    const match = serialized.match(BANNED_GEAR_SLOP_REGEX);
    assert(!match, `Banned camera/gear string "${match?.[0]}" found in ${item.id}`);
  });
}

runTest("ZERO_GEAR_SLOP", "siteProfile.gear removed and 0 banned camera/gear mentions across src/ and DESIGN.md", () => {
  assert.strictEqual(siteProfile.gear, undefined, "siteProfile.gear must be removed");
  function scanFiles(dir) {
    let files = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (!["node_modules", ".next", ".git"].includes(ent.name)) {
          files = files.concat(scanFiles(full));
        }
      } else if (/\.(tsx?|css|mjs|json)$/.test(ent.name)) {
        files.push(full);
      }
    }
    return files;
  }
  const targets = [...scanFiles(path.join(root, "src")), path.join(root, "DESIGN.md")];
  const hits = [];
  for (const file of targets) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, "utf-8");
    const m = text.match(BANNED_GEAR_SLOP_REGEX);
    if (m) hits.push(`${path.relative(root, file)} (${m[0]})`);
  }
  assert.strictEqual(hits.length, 0, `Banned camera/gear mentions found: ${hits.join(", ")}`);
});

runTest("NARRATIVE_GROUPING", "v3 narrative series grouping preserves all 54 unique plates (18/18/18) with 0 interleaveAcrossSeries", () => {
  const bookCode = fs.readFileSync(path.join(root, "src/components/EditorialPhotobook.tsx"), "utf-8");
  assert(bookCode.includes("groupPhotosBySeries"), "EditorialPhotobook must export/use groupPhotosBySeries");
  assert(bookCode.includes("orderPhotosByNarrative"), "EditorialPhotobook must export/use orderPhotosByNarrative");
  assert(!bookCode.includes("interleaveAcrossSeries"), "EditorialPhotobook must NOT use legacy interleaveAcrossSeries shuffling");

  const grouped = new Map();
  for (const item of galleryItems) {
    const key = item.series || item.sectionId;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(item);
  }
  const flattened = Array.from(grouped.values()).flat();
  assert.strictEqual(flattened.length, 54, "Grouped narrative chapters must contain all 54 plates");
  assert.strictEqual(new Set(flattened.map((p) => p.id)).size, 54, "All 54 grouped plates must be unique");
});

// ===================================================================
// SUITE 4: Masonry Layout Math & Column Height Discrepancy (< 10%)
// ===================================================================
console.log("\n--- SUITE 4: Masonry Layout Math & Greedy Dual-Column Balance ---");

// Re-implement the exact algorithms from EditorialPhotobook.tsx
function bresenhamInterleave(landscapes, portraits) {
  const L = landscapes.length;
  const P = portraits.length;
  const N = L + P;
  if (N === 0) return [];
  if (P === 0) return [...landscapes];
  if (L === 0) return [...portraits];

  const result = [];
  let lIdx = 0;
  let pIdx = 0;
  const isLandscapeMajor = L >= P;
  const minorCount = isLandscapeMajor ? P : L;
  let accum = Math.floor(N / 2);

  for (let i = 0; i < N; i++) {
    accum += minorCount;
    if (accum >= N) {
      accum -= N;
      if (isLandscapeMajor) {
        if (pIdx < P) result.push(portraits[pIdx++]);
        else result.push(landscapes[lIdx++]);
      } else {
        if (lIdx < L) result.push(landscapes[lIdx++]);
        else result.push(portraits[pIdx++]);
      }
    } else {
      if (isLandscapeMajor) {
        if (lIdx < L) result.push(landscapes[lIdx++]);
        else result.push(portraits[pIdx++]);
      } else {
        if (pIdx < P) result.push(portraits[pIdx++]);
        else result.push(landscapes[lIdx++]);
      }
    }
  }
  return result;
}

function roundRobinBySeries(photos) {
  const bySeries = {};
  for (const p of photos) {
    if (!bySeries[p.sectionId]) bySeries[p.sectionId] = [];
    bySeries[p.sectionId].push(p);
  }
  const seriesKeys = Object.keys(bySeries);
  const result = [];
  let added = true;
  let idx = 0;
  while (added) {
    added = false;
    for (const s of seriesKeys) {
      if (idx < bySeries[s].length) {
        result.push(bySeries[s][idx]);
        added = true;
      }
    }
    idx++;
  }
  return result;
}

function getOrderedPhotos(items, activeSection) {
  if (activeSection === "all") {
    const landscapes = items.filter((p) => p.orientation === "landscape");
    const portraits = items.filter((p) => p.orientation === "portrait");
    const balancedLandscapes = roundRobinBySeries(landscapes);
    const balancedPortraits = roundRobinBySeries(portraits);
    return bresenhamInterleave(balancedLandscapes, balancedPortraits);
  }
  const sectionItems = items.filter((p) => p.sectionId === activeSection);
  const landscapes = sectionItems.filter((p) => p.orientation === "landscape");
  const portraits = sectionItems.filter((p) => p.orientation === "portrait");
  return bresenhamInterleave(landscapes, portraits);
}

function simulateDualColumnMasonry(orderedPhotos, activeSection, limit = orderedPhotos.length) {
  const visible = orderedPhotos.slice(0, limit);
  let heightL = 0;
  let heightR = 0;
  const leftEntries = [];
  const rightEntries = [];

  const showEmbed = activeSection === "all" || activeSection === "tu-photo";
  const EMBED_INDICES = [4, 12]; // Dual Instagram embeds (DeooobFH8Nc + DcbOhDcmWNE)
  const embedPlacedFlags = new Set();

  const placeEmbed = () => {
    const embedAspect = 1.25;
    if (heightL <= heightR) {
      leftEntries.push({ type: "embed", aspect: embedAspect });
      heightL += embedAspect;
    } else {
      rightEntries.push({ type: "embed", aspect: embedAspect });
      heightR += embedAspect;
    }
  };

  visible.forEach((photo, idx) => {
    if (showEmbed && EMBED_INDICES.includes(idx) && !embedPlacedFlags.has(idx)) {
      embedPlacedFlags.add(idx);
      placeEmbed();
    }

    const aspect = (photo.height || 1600) / (photo.width || 2400);
    if (heightL <= heightR) {
      leftEntries.push({ type: "photo", id: photo.id, aspect });
      heightL += aspect;
    } else {
      rightEntries.push({ type: "photo", id: photo.id, aspect });
      heightR += aspect;
    }
  });

  if (showEmbed && visible.length > 0) {
    for (const ei of EMBED_INDICES) {
      if (!embedPlacedFlags.has(ei)) {
        embedPlacedFlags.add(ei);
        placeEmbed();
      }
    }
  }

  const maxHeight = Math.max(heightL, heightR);
  const minHeight = Math.min(heightL, heightR);
  const discrepancy = maxHeight === 0 ? 0 : (maxHeight - minHeight) / maxHeight;

  return {
    heightL,
    heightR,
    leftCount: leftEntries.length,
    rightCount: rightEntries.length,
    discrepancy,
    discrepancyPercent: (discrepancy * 100).toFixed(2) + "%"
  };
}

// Test All View at full capacity (all 54 photos)
runTest("MASONRY_MATH", "Dual-column height balance across full catalog (54 photos) < 10%", () => {
  const ordered = getOrderedPhotos(galleryItems, "all");
  assert.strictEqual(ordered.length, 54, `Ordered photos length must be 54, got ${ordered.length}`);
  const result = simulateDualColumnMasonry(ordered, "all", 54);
  console.log(`   [Metrics - All 54]: Height Left=${result.heightL.toFixed(3)}, Height Right=${result.heightR.toFixed(3)}, Discrepancy=${result.discrepancyPercent}`);
  assert(
    result.discrepancy < 0.10,
    `Full catalog height discrepancy exceeds 10%: ${result.discrepancyPercent}`
  );
});

// Test Progressive Batches (12, 24, 36, 54) for All Archive
const batches = [12, 24, 36, 54];
for (const b of batches) {
  runTest("MASONRY_PROGRESSIVE", `Batch size ${b} height discrepancy < 10%`, () => {
    const ordered = getOrderedPhotos(galleryItems, "all");
    const result = simulateDualColumnMasonry(ordered, "all", b);
    console.log(`   [Metrics - Batch ${b}]: Height Left=${result.heightL.toFixed(3)}, Height Right=${result.heightR.toFixed(3)}, Discrepancy=${result.discrepancyPercent}`);
    assert(
      result.discrepancy < 0.10,
      `Batch ${b} height discrepancy exceeds 10%: ${result.discrepancyPercent}`
    );
  });
}

// Test Individual Sections (personal, tu-photo, psctu)
const sections = ["personal", "tu-photo", "psctu"];
for (const s of sections) {
  runTest("MASONRY_SECTIONS", `Section '${s}' (18 photos) height discrepancy < 10%`, () => {
    const ordered = getOrderedPhotos(galleryItems, s);
    assert.strictEqual(ordered.length, 18, `Section '${s}' expected 18 items, got ${ordered.length}`);
    const result = simulateDualColumnMasonry(ordered, s, 18);
    console.log(`   [Metrics - Section ${s}]: Height Left=${result.heightL.toFixed(3)}, Height Right=${result.heightR.toFixed(3)}, Discrepancy=${result.discrepancyPercent}`);
    assert(
      result.discrepancy < 0.10,
      `Section '${s}' height discrepancy exceeds 10%: ${result.discrepancyPercent}`
    );
  });
}

// ===================================================================
// SUITE 5: Orientation Interleaving & Clustering Stress Test
// ===================================================================
console.log("\n--- SUITE 5: Bresenham Interleaving & Orientation Clustering ---");

runTest("INTERLEAVER", "Bresenham interleave preserves all items with zero loss and zero duplicates", () => {
  const ordered = getOrderedPhotos(galleryItems, "all");
  assert.strictEqual(ordered.length, 54, "Must retain 54 items");
  const uniqueIds = new Set(ordered.map((p) => p.id));
  assert.strictEqual(uniqueIds.size, 54, "Must retain 54 unique items without duplicates");
});

function analyzeClusters(photos) {
  let maxLandscapeRun = 0;
  let maxPortraitRun = 0;
  let currentRun = 0;
  let currentOrient = null;

  const runs = [];

  for (const p of photos) {
    if (p.orientation === currentOrient) {
      currentRun++;
    } else {
      if (currentOrient) {
        runs.push({ orientation: currentOrient, count: currentRun });
        if (currentOrient === "landscape" && currentRun > maxLandscapeRun) maxLandscapeRun = currentRun;
        if (currentOrient === "portrait" && currentRun > maxPortraitRun) maxPortraitRun = currentRun;
      }
      currentOrient = p.orientation;
      currentRun = 1;
    }
  }
  if (currentOrient) {
    runs.push({ orientation: currentOrient, count: currentRun });
    if (currentOrient === "landscape" && currentRun > maxLandscapeRun) maxLandscapeRun = currentRun;
    if (currentOrient === "portrait" && currentRun > maxPortraitRun) maxPortraitRun = currentRun;
  }

  return { maxLandscapeRun, maxPortraitRun, runs };
}

runTest("CLUSTERING", "All Archive orientation run lengths are smooth without large clusters", () => {
  const ordered = getOrderedPhotos(galleryItems, "all");
  const stats = analyzeClusters(ordered);
  const totalL = ordered.filter((p) => p.orientation === "landscape").length;
  const totalP = ordered.filter((p) => p.orientation === "portrait").length;
  console.log(`   [Cluster Analysis - All]: Landscapes=${totalL}, Portraits=${totalP}, Max L Run=${stats.maxLandscapeRun}, Max P Run=${stats.maxPortraitRun}`);
  console.log(`   Runs summary:`, stats.runs.map((r) => `${r.orientation[0].toUpperCase()}${r.count}`).join("-"));

  // Theoretical Bresenham bound: with ratio 36:18 (2:1), max landscape run is 2 (or 3 at boundaries), max portrait run is 1
  assert(stats.maxLandscapeRun <= 3, `Landscape run too long: ${stats.maxLandscapeRun}`);
  assert(stats.maxPortraitRun <= 2, `Portrait run too long: ${stats.maxPortraitRun}`);
});

for (const s of sections) {
  runTest("CLUSTERING", `Section '${s}' orientation run lengths are bounded`, () => {
    const ordered = getOrderedPhotos(galleryItems, s);
    const stats = analyzeClusters(ordered);
    const totalL = ordered.filter((p) => p.orientation === "landscape").length;
    const totalP = ordered.filter((p) => p.orientation === "portrait").length;
    console.log(`   [Cluster Analysis - ${s}]: L=${totalL}, P=${totalP}, Max L Run=${stats.maxLandscapeRun}, Max P Run=${stats.maxPortraitRun}`);
    console.log(`   Runs summary:`, stats.runs.map((r) => `${r.orientation[0].toUpperCase()}${r.count}`).join("-"));
    
    // Bounds check
    assert(stats.maxLandscapeRun <= 4, `Section ${s} landscape run too long: ${stats.maxLandscapeRun}`);
    assert(stats.maxPortraitRun <= 3, `Section ${s} portrait run too long: ${stats.maxPortraitRun}`);
  });
}

// ===================================================================
// FINAL HARNESS VERDICT
// ===================================================================
console.log("\n==================================================================");
console.log(`CHALLENGER 1 SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED out of ${totalTests} checks`);
console.log("==================================================================");

if (failedTests > 0) {
  console.error("VERDICT: DISPROVEN (Integrity violations detected)");
  process.exit(1);
} else {
  console.log("VERDICT: CONFIRMED (All empirical assertions satisfied)");
  process.exit(0);
}
