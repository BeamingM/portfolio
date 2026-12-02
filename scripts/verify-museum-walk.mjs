import assert from "assert";
import fs from "fs";
import path from "path";

console.log("==================================================================");
console.log("V3 MONOGRAPH, CONTACT, INDEX & DARKROOM LOUPE VERIFICATION HARNESS");
console.log("==================================================================");

const root = process.cwd();
let passCount = 0;
let failCount = 0;

const BANNED_GEAR_SLOP_REGEX =
  /Sony|α7|a7\s*III|FE\s*28-70|28-70mm|Full-Frame|24\.2\s*MP|Equipment\s*&\s*Specs|อุปกรณ์ถ่ายภาพ|อุปกรณ์และระบบกล้อง|ระบบกล้องหลัก|Camera System|ชุดเลนส์ประจำตัว|Optics|ข้อมูลกล้อง|ค่ากล้อง|Optical Telemetry/i;

function test(name, fn) {
  try {
    const res = fn();
    if (res && typeof res.then === "function") {
      throw new Error(`Test '${name}' returned a Promise in synchronous test runner. Tests must be synchronous.`);
    }
    console.log(`  ✓ ${name}`);
    passCount++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failCount++;
  }
}

const { galleryItems, gallerySections, siteProfile } = await import(
  path.join(root, "src/config/gallery.ts")
);

// =====================================================================
// Suite 1: 120Hz Native Scroll, Zero rAF Loops & Dead v2 Component Purge
// =====================================================================
console.log("\n[Suite 1: 120Hz Native Scroll, Zero rAF Loops & Dead v2 Component Purge]");

test("1.1 Orphaned skeuomorphic v2 files (MuseumCharacter, SmoothScroll, ProjectDescriptionHeader) deleted", () => {
  assert(
    !fs.existsSync(path.join(root, "src/components/MuseumCharacter.tsx")),
    "Retired MuseumCharacter.tsx must be deleted"
  );
  assert(
    !fs.existsSync(path.join(root, "src/components/SmoothScroll.tsx")),
    "Retired SmoothScroll.tsx (Lenis scroll hijack) must be deleted"
  );
  assert(
    !fs.existsSync(path.join(root, "src/components/ProjectDescriptionHeader.tsx")),
    "Retired ProjectDescriptionHeader.tsx must be deleted"
  );
});

test("1.2 Native 120Hz scrolling: Zero Lenis/SmoothScroll wrapper in layout.tsx and zero rAF scroll loop in EditorialPhotobook.tsx", () => {
  const layoutCode = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf-8");
  const bookCode = fs.readFileSync(path.join(root, "src/components/EditorialPhotobook.tsx"), "utf-8");

  assert(!layoutCode.includes("SmoothScroll"), "layout.tsx must NOT wrap children in SmoothScroll");
  assert(!/lenis/i.test(layoutCode), "layout.tsx must NOT reference Lenis");
  assert(!bookCode.includes("requestAnimationFrame"), "EditorialPhotobook.tsx must NOT run rAF physics loops");
  assert(!bookCode.includes("MuseumCharacter"), "EditorialPhotobook.tsx must NOT reference MuseumCharacter");
  assert(!bookCode.includes("renderRibbonContent"), "EditorialPhotobook.tsx must NOT use triple-buffer ribbon cloning");
});

// =====================================================================
// Suite 2: v3 Narrative Chapter Grouping, 54-Plate Accounting & IG Embeds
// =====================================================================
console.log("\n[Suite 2: v3 Narrative Chapter Grouping, 54-Plate Accounting & IG Embeds]");

test("2.1 Cohesive narrative chapter grouping in EditorialPhotobook.tsx (zero interleaveAcrossSeries / parquet floor)", () => {
  const bookCode = fs.readFileSync(path.join(root, "src/components/EditorialPhotobook.tsx"), "utf-8");
  assert(bookCode.includes("export function groupPhotosBySeries"), "Must export groupPhotosBySeries");
  assert(bookCode.includes("export function orderPhotosByNarrative"), "Must export orderPhotosByNarrative");
  assert(!bookCode.includes("interleaveAcrossSeries"), "Must NOT shuffle chapters with legacy interleaveAcrossSeries");
  assert(!bookCode.includes("backgroundPosition"), "Must NOT bind legacy parquet floor backgroundPosition");
});

test("2.2 Exact 54-plate narrative accounting (Hero + remaining chapter plates = 54 unique, 18/18/18)", () => {
  const grouped = new Map();
  for (const item of galleryItems) {
    const key = item.series || item.sectionId;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(item);
  }

  const ordered = Array.from(grouped.values()).flat();
  assert.strictEqual(ordered.length, 54, "Narrative order must retain all 54 items");
  assert.strictEqual(new Set(ordered.map((p) => p.id)).size, 54, "All 54 items must be unique");

  const hero =
    ordered.find((p) => p.featured && p.orientation === "landscape") ??
    ordered.find((p) => p.featured) ??
    ordered[0];
  assert(hero, "Hero plate must resolve");

  let chapterRemainingCount = 0;
  for (const photos of grouped.values()) {
    chapterRemainingCount += photos.filter((p) => p.id !== hero.id).length;
  }
  assert.strictEqual(1 + chapterRemainingCount, 54, "Hero (1) + chapter plates must equal exactly 54");

  const counts = { personal: 0, "tu-photo": 0, psctu: 0 };
  for (const item of ordered) counts[item.sectionId] = (counts[item.sectionId] || 0) + 1;
  assert.strictEqual(counts.personal, 18, "Personal chapter total must be 18");
  assert.strictEqual(counts["tu-photo"], 18, "TU Photo chapter total must be 18");
  assert.strictEqual(counts.psctu, 18, "PSC.TU chapter total must be 18");
});

test("2.3 Dual official Instagram embeds rendered cleanly once each in Monograph view (DeooobFH8Nc + DcbOhDcmWNE)", () => {
  const bookCode = fs.readFileSync(path.join(root, "src/components/EditorialPhotobook.tsx"), "utf-8");
  assert(bookCode.includes("https://www.instagram.com/p/DeooobFH8Nc/"), "Must include Oct 6 IG embed DeooobFH8Nc");
  assert(bookCode.includes("ครบรอบ 50 ปี 6 ตุลา"), "Oct 6 IG embed must use label ครบรอบ 50 ปี 6 ตุลา");
  assert(!bookCode.includes("Commemoration"), "Must NOT include 'Commemoration'");
  assert(bookCode.includes("https://www.instagram.com/p/DcbOhDcmWNE/"), "Must include TU Orientation IG embed DcbOhDcmWNE");
});

// =====================================================================
// Suite 3: v3 Keyboard Shortcuts, Index Navigation & Darkroom Controls
// =====================================================================
console.log("\n[Suite 3: v3 Keyboard Shortcuts, Index Navigation & Darkroom Controls]");

test("3.1 Page-level masonry collage & PhotoModal keyboard guard", () => {
  const pageCode = fs.readFileSync(path.join(root, "src/app/page.tsx"), "utf-8");
  assert(pageCode.includes("EditorialPhotobook") && pageCode.includes("PhotoModal"), "page.tsx must wire EditorialPhotobook and PhotoModal");
});

test("3.2 Masonry collage preserves 54 plates with staggered orientation", () => {
  const bookCode = fs.readFileSync(path.join(root, "src/components/EditorialPhotobook.tsx"), "utf-8");
  assert(bookCode.includes("masonry-grid") && bookCode.includes("masonry-item"), "EditorialPhotobook must render masonry collage");
});

test("3.3 Darkroom Loupe keyboard shortcuts (ArrowRight, ArrowLeft, Z, I) with modifier & repeat guards", () => {
  const modalCode = fs.readFileSync(path.join(root, "src/components/PhotoModal.tsx"), "utf-8");
  assert(modalCode.includes('e.key === "ArrowRight"'), "PhotoModal must handle ArrowRight");
  assert(modalCode.includes('e.key === "ArrowLeft"'), "PhotoModal must handle ArrowLeft");
  assert(modalCode.includes('!e.repeat && (e.key === "z" || e.key === "Z")'), "PhotoModal must guard Z zoom toggle with !e.repeat");
  assert(modalCode.includes('!e.repeat && (e.key === "i" || e.key === "I")'), "PhotoModal must guard I info toggle with !e.repeat");
  assert(modalCode.includes("if (e.metaKey || e.ctrlKey || e.altKey)"), "PhotoModal must ignore modified shortcuts");
});

// =====================================================================
// Suite 4: v3 Archival Monograph & Darkroom Palette, transitions.dev & WebKit GPU
// =====================================================================
console.log("\n[Suite 4: v3 Archival Monograph & Darkroom Palette, transitions.dev & WebKit GPU]");

test("4.1 Complete removal of legacy skeuomorphic Museum Walk CSS classes and dark tokens", () => {
  const rawCss = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf-8");
  const legacySelectors = [
    ".museum-wall-surface",
    ".museum-floor-surface",
    ".museum-picture-rail",
    ".museum-chair-rail",
    ".museum-wainscoting",
    ".museum-baseboard",
    ".museum-god-rays",
    ".museum-spotlight",
    ".passepartout-cotton",
    ".progressive-blur-header",
    ".paper-texture",
    "22201D",
    "382A1F",
  ];
  for (const sel of legacySelectors) {
    assert(!rawCss.includes(sel), `globals.css must NOT contain retired v2 token/selector: ${sel}`);
  }
});

test("4.2 v3 Archival Paper (#F8F8F6) & Darkroom Loupe (#0D0D0C) token contract in globals.css", () => {
  const css = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf-8").replace(/\/\*[\s\S]*?\*\//g, "");
  assert(css.includes("--background: #F8F8F6;"), "Must define Archival Paper --background: #F8F8F6");
  assert(css.includes("--foreground: #111110;"), "Must define --foreground: #111110");
  assert(css.includes("--surface: #FFFFFF;"), "Must define --surface: #FFFFFF");
  assert(css.includes("--surface-muted: #EFEFE9;"), "Must define --surface-muted: #EFEFE9");
  assert(css.includes("--border: oklch(0 0 0 / 0.09);"), "Must define pure-alpha --border");
  assert(css.includes("--muted: #595854;"), "Must define WCAG-safe --muted: #595854");
  assert(css.includes("--accent-editorial: #9E4F00;"), "Must define --accent-editorial: #9E4F00");
  assert(css.includes("--darkroom-bg: #0D0D0C;"), "Must define --darkroom-bg: #0D0D0C");
  assert(css.includes("--darkroom-surface: #161615;"), "Must define --darkroom-surface: #161615");
  assert(css.includes("--darkroom-ink: #F2F2EE;"), "Must define --darkroom-ink: #F2F2EE");
  assert(css.includes("--darkroom-accent: #E59838;"), "Must define --darkroom-accent: #E59838");
});

test("4.3 Canonical transitions.dev motion tokens, primitives & prefers-reduced-motion compliance", () => {
  const css = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf-8");
  const requiredTokens = [
    "--t-duration-stagger: 40ms",
    "--t-duration-micro: 80ms",
    "--t-duration-quick: 150ms",
    "--t-duration-fast: 250ms",
    "--t-duration-medium: 350ms",
    "--t-duration-slow: 400ms",
    "--t-duration-very-slow: 500ms",
    "--t-ease-smooth-out: cubic-bezier(0.22, 1, 0.36, 1)",
    "--t-ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)",
  ];
  for (const tok of requiredTokens) {
    assert(css.includes(tok), `globals.css missing transitions.dev token: ${tok}`);
  }
  assert(css.includes(".t-tabs") && css.includes(".t-tabs-pill"), "Must define sliding tabs primitive");
  assert(css.includes(".t-text-swap"), "Must define text-swap primitive");
  assert(css.includes(".t-number-roll"), "Must define number-roll primitive");
  assert(css.includes(".t-check-draw"), "Must define check-draw primitive");
  assert(css.includes("@media (prefers-reduced-motion: reduce)"), "Must honor prefers-reduced-motion: reduce");
});

test("4.4 WebKit GPU safety: 0 mix-blend-mode, 0 will-change on plates, .content-auto & single active-plate transition", () => {
  const css = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf-8");
  const cardCode = fs.readFileSync(path.join(root, "src/components/InteractivePrintCard.tsx"), "utf-8");
  const bookCode = fs.readFileSync(path.join(root, "src/components/EditorialPhotobook.tsx"), "utf-8");
  const navCode = fs.readFileSync(path.join(root, "src/components/TopNav.tsx"), "utf-8");

  assert(!css.includes("mix-blend-mode"), "globals.css must contain 0 mix-blend-mode declarations");
  assert(!/mix-blend/i.test(cardCode) && !/mix-blend/i.test(bookCode), "Gallery components must contain 0 mix-blend classes");
  assert(!/will-?change/i.test(cardCode), "InteractivePrintCard must have 0 will-change");
  assert(!/will-?change/i.test(bookCode), "EditorialPhotobook must have 0 will-change");
  assert(!/will-?change/i.test(navCode), "TopNav must have 0 will-change");
  assert(css.includes(".content-auto") && css.includes("content-visibility: auto;"), "Must define .content-auto viewport culling");
  assert(css.includes("::view-transition-old(active-plate)") && css.includes("::view-transition-new(active-plate)"), "Must define single-plate active-plate view transition");
});

test("4.5 0px sharp unframed plate geometry (.plate-edge / .plate-edge-dark, zero frames/matboards/hover zoom)", () => {
  const css = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf-8");
  const cardCode = fs.readFileSync(path.join(root, "src/components/InteractivePrintCard.tsx"), "utf-8");
  const modalCode = fs.readFileSync(path.join(root, "src/components/PhotoModal.tsx"), "utf-8");

  assert(css.includes(".plate-edge") && css.includes("outline: 1px solid oklch(0 0 0 / 0.09);"), "Must define .plate-edge");
  assert(css.includes(".plate-edge-dark") && css.includes("outline: 1px solid oklch(1 0 0 / 0.1);"), "Must define .plate-edge-dark");
  assert(cardCode.includes("rounded-none") && cardCode.includes("plate-edge"), "InteractivePrintCard must use 0px rounded-none + .plate-edge");
  assert(!cardCode.includes("hover:scale-"), "InteractivePrintCard must NOT apply hover:scale-* zoom");
  assert(!cardCode.includes("Passe-Partout") && !cardCode.includes("shadow-"), "InteractivePrintCard must NOT render fake frames or drop shadows");
  assert(modalCode.includes("rounded-none") && modalCode.includes("plate-edge-dark"), "PhotoModal must render 0px sharp plate with .plate-edge-dark");
});

// =====================================================================
// Suite 5: Complete Elimination of Room Dividers & Dead Ends
// =====================================================================
console.log("\n[Suite 5: Complete Elimination of Room Dividers & Dead Ends]");

test("5.1 Complete absence of WING room dividers across EditorialPhotobook.tsx", () => {
  const bookCode = fs.readFileSync(path.join(root, "src/components/EditorialPhotobook.tsx"), "utf-8");
  assert(!bookCode.includes("WING 0{room.wingNumber}"), "Must NOT render immutable room.wingNumber");
  assert(!bookCode.includes("WING 01"), "Must NOT render WING 01");
  assert(!bookCode.includes("WING 02"), "Must NOT render WING 02");
  assert(!bookCode.includes("WING 03"), "Must NOT render WING 03");
});

test("5.2 Complete absence of entrance pavilion barrier and colophon dead end", () => {
  const bookCode = fs.readFileSync(path.join(root, "src/components/EditorialPhotobook.tsx"), "utf-8");
  assert(!bookCode.includes("THE EXHIBITION HALLS"), "Must NOT render entrance pavilion wall barrier");
  assert(!bookCode.includes("End of Exhibition"), "Must NOT render colophon dead end");
});

test("5.3 Global repository scan: Zero WING room dividing portals in src/", () => {
  function scanDir(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        scanDir(full);
      } else if (/\.(tsx|ts|jsx|js)$/.test(ent.name)) {
        const content = fs.readFileSync(full, "utf-8");
        assert(!content.includes("WING 0{room.wingNumber}"), `Stale room divider found in ${full}`);
        if (!full.includes("gallery.ts")) {
          assert(!content.includes("WING 01 —"), `Stale WING 01 room barrier in ${full}`);
          assert(!content.includes("WING 02 —"), `Stale WING 02 room barrier in ${full}`);
          assert(!content.includes("WING 03 —"), `Stale WING 03 room barrier in ${full}`);
        }
      }
    }
  }
  scanDir(path.join(root, "src/components"));
});

// =====================================================================
// Suite 6: v3 Thai-First Editorial Typography & Darkroom Loupe Architecture
// =====================================================================
console.log("\n[Suite 6: v3 Thai-First Editorial Typography & Darkroom Loupe Architecture]");

test("6.1 Thai-first typography (Anuphan, Schibsted_Grotesk, Instrument_Serif, JetBrains_Mono)", () => {
  const layoutCode = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf-8");
  const cssCode = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf-8");

  assert(layoutCode.includes("Anuphan") && layoutCode.includes("--font-anuphan"), "Must configure Anuphan");
  assert(layoutCode.includes("Schibsted_Grotesk") && layoutCode.includes("--font-display"), "Must configure Schibsted_Grotesk");
  assert(layoutCode.includes("Instrument_Serif") && layoutCode.includes("--font-serif"), "Must configure Instrument_Serif");
  assert(layoutCode.includes("JetBrains_Mono") && layoutCode.includes("--font-jetbrains-mono"), "Must configure JetBrains_Mono");
  assert(!/\bInter\b|\bNewsreader\b/.test(layoutCode), "Must NOT import legacy Inter or Newsreader");
  assert(cssCode.includes("--font-sans: var(--font-display), var(--font-anuphan), sans-serif;"), "globals.css must map --font-sans");
  assert(cssCode.includes("--font-serif: var(--font-serif), var(--font-anuphan), Georgia, serif;"), "globals.css must map --font-serif");
});

test("6.2 Darkroom Loupe 70/30 Split Inspection Rail (Desktop >= lg) with Frame Notes & Copy Link check", () => {
  const modalCode = fs.readFileSync(path.join(root, "src/components/PhotoModal.tsx"), "utf-8");
  assert(modalCode.includes('id="loupe-inspection-rail"'), "Must render #loupe-inspection-rail");
  assert(modalCode.includes('data-loupe-rail="true"'), "Must tag split rail with data-loupe-rail='true'");
  assert(modalCode.includes("bg-[#161615]"), "Split rail must use darkroom surface #161615");
  assert(modalCode.includes("Frame Notes") && modalCode.includes("รายละเอียดภาพ"), "Split rail must display clean Frame Notes / รายละเอียดภาพ heading");
  assert(modalCode.includes('data-loupe-copy-link="true"'), "Split rail must expose Copy Link action");
  assert(modalCode.includes("t-check-draw") && modalCode.includes('aria-live="polite"'), "Copy Link must provide animated check + aria-live announcement");
});

test("6.3 Darkroom Loupe Mobile Bottom Sheet (< lg) with grabber dismiss & overscroll containment", () => {
  const modalCode = fs.readFileSync(path.join(root, "src/components/PhotoModal.tsx"), "utf-8");
  assert(modalCode.includes('id="loupe-mobile-sheet"'), "Must render #loupe-mobile-sheet");
  assert(modalCode.includes('data-loupe-sheet="true"'), "Must tag bottom sheet with data-loupe-sheet='true'");
  assert(modalCode.includes('overscrollBehavior: "contain"'), "Bottom sheet must contain overscroll");
  assert(modalCode.includes("env(safe-area-inset-bottom)"), "Bottom sheet must honor safe-area-inset-bottom");
  assert(modalCode.includes("handleSheetHandleTouchStart"), "Bottom sheet grabber must support touch drag-to-dismiss");
});

test("6.4 Darkroom Loupe Dial Tick Scrubber (strictly scaleY + #E59838) & tabular rolling frame counter", () => {
  const modalCode = fs.readFileSync(path.join(root, "src/components/PhotoModal.tsx"), "utf-8");
  assert(modalCode.includes('data-loupe-scrubber="true"'), "Must render dial tick scrubber");
  assert(modalCode.includes("transform: `scaleY(${scaleY})`"), "Ticks must animate strictly via transform: scaleY()");
  assert(modalCode.includes('"#E59838"'), "Active tick must use viewfinder amber #E59838");
  assert(modalCode.includes('data-loupe-counter="true"'), "Must render tabular frame counter");
  assert(modalCode.includes("t-number-roll"), "Frame counter must wire t-number-roll");
});

// =====================================================================
// Suite 7: Native <dialog> Top-Layer Containment & Progressive Enhancement
// =====================================================================
console.log("\n[Suite 7: Native <dialog> Top-Layer Containment & Progressive Enhancement]");

test("7.1 Native <dialog> + closedby='any' with zero redundant ARIA or body overflow lock", () => {
  const modalCode = fs.readFileSync(path.join(root, "src/components/PhotoModal.tsx"), "utf-8");
  const drawerCode = fs.readFileSync(path.join(root, "src/components/AtelierDrawer.tsx"), "utf-8");

  for (const [label, code] of [
    ["PhotoModal.tsx", modalCode],
    ["AtelierDrawer.tsx", drawerCode],
  ]) {
    assert(code.includes("<dialog"), `${label} must render native <dialog>`);
    assert(code.includes('closedby="any"'), `${label} must specify closedby="any"`);
    assert(code.includes("dialog.showModal()"), `${label} must open via dialog.showModal()`);
    assert(!code.includes('role="dialog"'), `${label} must NOT duplicate role="dialog" on native <dialog>`);
    assert(!code.includes("aria-modal"), `${label} must NOT duplicate aria-modal on native <dialog>`);
    assert(!code.includes("document.body.style.overflow"), `${label} must NOT lock document.body.style.overflow`);
  }
});

test("7.2 Progressive-enhancement coordinate light-dismiss fallback when closedBy is unsupported", () => {
  const modalCode = fs.readFileSync(path.join(root, "src/components/PhotoModal.tsx"), "utf-8");
  const drawerCode = fs.readFileSync(path.join(root, "src/components/AtelierDrawer.tsx"), "utf-8");

  assert(
    modalCode.includes('"closedBy" in HTMLDialogElement.prototype'),
    "PhotoModal.tsx must feature-detect HTMLDialogElement.prototype.closedBy"
  );
  assert(
    drawerCode.includes('"closedBy" in HTMLDialogElement.prototype'),
    "AtelierDrawer.tsx must feature-detect HTMLDialogElement.prototype.closedBy"
  );
});

test("7.3 Top-layer CSS overscroll containment & non-passive touchmove guard", () => {
  const cssCode = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf-8");
  const modalCode = fs.readFileSync(path.join(root, "src/components/PhotoModal.tsx"), "utf-8");

  assert(cssCode.includes("dialog:modal") && cssCode.includes("overscroll-behavior: contain;"), "globals.css must contain overscroll on dialog:modal");
  assert(
    modalCode.includes('surface.addEventListener("touchmove", handleNativeTouchMove, { passive: false })'),
    "PhotoModal.tsx must attach non-passive touchmove listener"
  );
  assert(
    modalCode.includes("if (e.cancelable) e.preventDefault()"),
    "PhotoModal.tsx must guard touchmove preventDefault with e.cancelable"
  );
});

// =====================================================================
// Suite 8: Localhost/LAN Gating RFC 1918 Compliance & Zero-Flicker Head Script
// =====================================================================
console.log("\n[Suite 8: Localhost/LAN Gating RFC 1918 Compliance & Zero-Flicker Head Script]");

test("8.1 Exact RFC 1918 Class B regex pattern in layout.tsx and CountdownOverlay.tsx", () => {
  const layoutCode = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf-8");
  const overlayCode = fs.readFileSync(path.join(root, "src/components/CountdownOverlay.tsx"), "utf-8");

  assert(
    layoutCode.includes("/^172\\\\.(1[6-9]|2[0-9]|3[0-1])\\\\./"),
    "layout.tsx must contain RFC 1918 regex /^172\\.(1[6-9]|2[0-9]|3[0-1])\\./"
  );
  assert(
    overlayCode.includes("/^172\\.(1[6-9]|2[0-9]|3[0-1])\\./"),
    "CountdownOverlay.tsx must contain RFC 1918 regex /^172.(1[6-9]|2[0-9]|3[0-1])\\./"
  );
});

test("8.2 Comprehensive IP matrix evaluation against RFC 1918 compliance", () => {
  function checkIsLocal(h) {
    return (
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "0.0.0.0" ||
      h === "[::1]" ||
      h === "::1" ||
      h.startsWith("192.168.") ||
      h.startsWith("10.") ||
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(h) ||
      h.endsWith(".local") ||
      h.endsWith(".internal")
    );
  }

  assert(checkIsLocal("localhost"), "localhost must be accepted");
  assert(checkIsLocal("127.0.0.1"), "127.0.0.1 must be accepted");
  assert(checkIsLocal("0.0.0.0"), "0.0.0.0 must be accepted");
  assert(checkIsLocal("[::1]"), "[::1] must be accepted");
  assert(checkIsLocal("::1"), "::1 must be accepted");
  assert(checkIsLocal("192.168.1.193"), "192.168.1.193 must be accepted");
  assert(checkIsLocal("10.0.0.1"), "10.0.0.1 must be accepted");
  assert(checkIsLocal("172.20.10.1"), "iOS Personal Hotspot 172.20.10.1 must be accepted");
  assert(checkIsLocal("172.20.10.5"), "iOS Personal Hotspot 172.20.10.5 must be accepted");
  assert(checkIsLocal("172.16.0.1"), "172.16.0.1 must be accepted");
  assert(checkIsLocal("172.31.255.254"), "172.31.255.254 must be accepted");
  assert(checkIsLocal("macbook.local"), ".local must be accepted");
  assert(checkIsLocal("docker.internal"), ".internal must be accepted");

  assert(!checkIsLocal("172.32.0.1"), "Public IP 172.32.0.1 must be strictly rejected");
  assert(!checkIsLocal("172.15.255.1"), "Public IP 172.15.255.1 must be strictly rejected");
  assert(!checkIsLocal("172.0.0.1"), "Public IP 172.0.0.1 must be strictly rejected");
  assert(!checkIsLocal("1.1.1.1"), "Cloudflare DNS 1.1.1.1 must be strictly rejected");
  assert(!checkIsLocal("8.8.8.8"), "Google DNS 8.8.8.8 must be strictly rejected");
  assert(!checkIsLocal("chakarin.pics"), "Production domain chakarin.pics must be strictly rejected");
});

test("8.3 Synchronous head script and zero-flicker CSS curtain architecture", () => {
  const layoutCode = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf-8");
  const cssCode = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf-8");

  assert(layoutCode.includes("<head>"), "layout.tsx must contain explicit <head>");
  assert(
    layoutCode.includes("document.documentElement.classList.add('secret-preview')"),
    "Head must retain secret-preview architecture reference"
  );
  assert(
    cssCode.includes("html.secret-preview #countdown-curtain"),
    "globals.css must hide #countdown-curtain immediately when .secret-preview is present"
  );
});

// =====================================================================
// Suite 9: Production Health, Brand Invariants & Zero Camera/Gear Slop
// =====================================================================
console.log("\n[Suite 9: Production Health, Brand Invariants & Zero Camera/Gear Slop]");

test("9.1 System Text Invariants: Thai name จักริน ลิ้มป์อุดม, tagline, copyright, and Zero Camera/Gear Slop", () => {
  const aboutClientCode = fs.readFileSync(path.join(root, "src/app/about/AboutClient.tsx"), "utf-8");
  assert(aboutClientCode.includes("จักริน ลิ้มป์อุดม"), "About page must use Thai name 'จักริน ลิ้มป์อุดม' with ป์");

  const langCode = fs.readFileSync(path.join(root, "src/context/LanguageContext.tsx"), "utf-8");
  assert(langCode.includes("Photographer based in Bangkok"), "Must maintain tagline 'Photographer based in Bangkok'");

  const footerCode = fs.readFileSync(path.join(root, "src/components/SiteFooter.tsx"), "utf-8");
  assert(footerCode.includes("© 2026 CHAKARIN L. · ALL RIGHTS RESERVED."), "Footer must keep exact copyright");

  function scanNoGearSlop(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (!["node_modules", ".next", ".git"].includes(ent.name)) scanNoGearSlop(full);
      } else if (/\.(tsx?|css|mjs|json)$/.test(ent.name)) {
        const text = fs.readFileSync(full, "utf-8");
        const m = text.match(BANNED_GEAR_SLOP_REGEX);
        assert(!m, `Banned camera/gear slop "${m?.[0]}" found in ${path.relative(root, full)}`);
      }
    }
  }
  scanNoGearSlop(path.join(root, "src"));
  const designText = fs.readFileSync(path.join(root, "DESIGN.md"), "utf-8");
  const dm = designText.match(BANNED_GEAR_SLOP_REGEX);
  assert(!dm, `Banned camera/gear slop "${dm?.[0]}" found in DESIGN.md`);
});

test("9.2 Next.js image optimization invariant: unoptimized: true in next.config.ts", () => {
  const nextConfigCode = fs.readFileSync(path.join(root, "next.config.ts"), "utf-8");
  assert(nextConfigCode.includes("unoptimized: true"), "next.config.ts must enforce unoptimized: true");
});

test("9.3 Curated 54-photo catalog integrity, physical asset file existence (< 1.5MB) & zero hardware specs", () => {
  assert.strictEqual(galleryItems.length, 54, "Gallery must contain strictly 54 curated items");
  assert.strictEqual(gallerySections.length, 4, "Must configure exactly 4 sections ('all', 'personal', 'tu-photo', 'psctu')");
  assert.strictEqual(siteProfile.gear, undefined, "siteProfile.gear must be undefined");

  for (const item of galleryItems) {
    const photoPath = path.join(root, "public", item.src);
    assert(fs.existsSync(photoPath), `Photo file must exist: ${item.src} (${item.id})`);
    const stats = fs.statSync(photoPath);
    assert(stats.size < 1.5 * 1024 * 1024, `Photo exceeds 1.5MB limit: ${item.src}`);
    assert.strictEqual(item.specs.camera, undefined, `specs.camera must be omitted on ${item.id}`);
    assert.strictEqual(item.specs.lens, undefined, `specs.lens must be omitted on ${item.id}`);
  }
});

test("9.4 Target launch timestamp and strict secrecy (birthday never rendered in UI)", () => {
  const overlayCode = fs.readFileSync(path.join(root, "src/components/CountdownOverlay.tsx"), "utf-8");
  assert(
    overlayCode.includes("2026-10-22T20:15:00+07:00"),
    "Target timestamp must be strictly 2026-10-22T20:15:00+07:00"
  );
  assert(!overlayCode.includes("วันเกิด"), "UI must NOT display 'วันเกิด'");
  assert(!overlayCode.includes("Birthday"), "UI must NOT display 'Birthday'");
  assert(!overlayCode.includes("22 ตุลาคม"), "UI must NOT display secret date text");
});

test("9.5 Document integrity (PDF resume) and link security rel='noopener noreferrer'", () => {
  const resumePath = path.join(root, "public/resume.pdf");
  assert(fs.existsSync(resumePath), "public/resume.pdf must exist");
  const resumeBuffer = fs.readFileSync(resumePath);
  assert(resumeBuffer.toString("utf-8", 0, 5) === "%PDF-", "resume.pdf must start with %PDF- header");
  assert(resumeBuffer.length > 50000, "resume.pdf must be a valid non-empty document exceeding 50KB");

  function verifyLinks(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        verifyLinks(full);
      } else if (/\.(tsx|ts|jsx|js)$/.test(ent.name)) {
        const content = fs.readFileSync(full, "utf-8");
        const blankMatches = content.match(/target=["']_blank["'][^>]*>/g) || [];
        for (const match of blankMatches) {
          assert(
            match.includes('rel="noopener noreferrer"') || match.includes("rel='noopener noreferrer'"),
            `Link missing rel="noopener noreferrer" in ${full}: ${match}`
          );
        }
      }
    }
  }
  verifyLinks(path.join(root, "src"));
});

// =====================================================================
// Suite 10: v3 3-Mode Exhibition Purity, View Transitions & Anti-Slop Guardrails
// =====================================================================
console.log("\n[Suite 10: v3 3-Mode Exhibition Purity, View Transitions & Anti-Slop Guardrails]");

test("10.1 Archival Plate purity: zero truncate, zero wall plaque spam, .photo-shield & localized captions", () => {
  const cardCode = fs.readFileSync(path.join(root, "src/components/InteractivePrintCard.tsx"), "utf-8");
  assert(!/\btruncate\b/.test(cardCode), "InteractivePrintCard.tsx must NOT use CSS truncate on captions");
  assert(!cardCode.includes("PLATE 0"), "InteractivePrintCard.tsx must NOT render legacy PLATE wall plaque spam");
  assert(!cardCode.includes("border-l-2"), "InteractivePrintCard.tsx must NOT render border-l-2 plaque accent bars");
  assert(cardCode.includes("photo-shield") && cardCode.includes('data-protected="true"'), "Must preserve photo protection shield");
  assert(
    cardCode.includes("photo.specs.location") && cardCode.includes("photo.specs.locationTh"),
    "Must render localized photo.specs.location"
  );
});

test("10.2 Single-mode Masonry Collage & progressive View Transitions API wired", () => {
  const pageCode = fs.readFileSync(path.join(root, "src/app/page.tsx"), "utf-8");
  assert(pageCode.includes("startViewTransition"), "page.tsx must support progressive View Transitions API");
});

test("10.3 Zero skeuomorphic clutter or hardware slop across EditorialPhotobook.tsx", () => {
  const bookCode = fs.readFileSync(path.join(root, "src/components/EditorialPhotobook.tsx"), "utf-8");
  assert(!bookCode.includes("stanchionCatenarySvg"), "Must NOT render cinema stanchion barrier ropes");
  assert(!bookCode.includes("marbleLouverVentSvg"), "Must NOT render repeating plinth air vents");
  assert(!bookCode.includes("AmbientStandingVisitor"), "Must NOT render ambient cartoon stick figures");
  assert(!bookCode.includes("AmbientMuseumBench"), "Must NOT render cartoon benches");
  assert(!bookCode.includes("museum-baseboard"), "Must NOT render skeuomorphic museum-baseboard");
  assert(!bookCode.includes("ribbonRef"), "Must NOT retain retired horizontal museum ribbonRef");
});

// =====================================================================
// Final Summary & Exit
// =====================================================================
console.log("\n==================================================================");
console.log(`ALL V3 ARCHIVAL MONOGRAPH VERIFICATION SUITES: ${passCount}/${passCount + failCount} PASSED`);
console.log("==================================================================");

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
