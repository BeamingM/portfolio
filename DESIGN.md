---
name: "CHAKARIN L. / BeamingMotion — Design System"
version: "3.0.0"
description: "Single-mode Archival Monograph / Editorial Collage, Darkroom Loupe, and Darkroom Photobooth monochrome design system for chakarin.pics (Next.js App Router, Tailwind CSS v4, transitions.dev motion tokens)."
identity:
  brand: "CHAKARIN L. / BeamingMotion"
  author: "Chakarin Limudom (จักริน ลิ้มป์อุดม)"
  tagline: "Photographer based in Bangkok"
  domain: "https://chakarin.pics"
themes:
  archival-paper:
    background: "#F8F8F6"
    foreground: "#111110"
    surface: "#FFFFFF"
    surface_muted: "#EFEFE9"
    border: "oklch(0 0 0 / 0.09)"
    border_subtle: "oklch(0 0 0 / 0.06)"
    muted: "#595854"
    accent_editorial: "#9E4F00"
  darkroom-loupe:
    background: "#0D0D0C"
    surface: "#161615"
    elevated: "#222220"
    ink: "#F2F2EE"
    muted: "#8E8D88"
    border: "oklch(1 0 0 / 0.1)"
    accent: "#E59838"
typography:
  sans: "Schibsted Grotesk, Anuphan, sans-serif"
  serif: "Instrument Serif, Anuphan, Georgia, serif"
  mono: "JetBrains Mono, Anuphan, monospace"
  license: "SIL OFL 1.1 (self-hosted via next/font/google)"
motion:
  system: "transitions.dev"
  stagger: "40ms"
  micro: "80ms"
  quick: "150ms"
  fast: "250ms"
  medium: "350ms"
  slow: "400ms"
  very_slow: "500ms"
  ease_smooth_out: "cubic-bezier(0.22, 1, 0.36, 1)"
  ease_drawer: "cubic-bezier(0.32, 0.72, 0, 1)"
  view_transition_duration: "240ms"
gpu_budget:
  native_scroll: "120Hz ProMotion & Chromium native vertical scroll (zero Lenis / rAF scroll hijack)"
  mix_blend_mode_on_galleries: 0
  persistent_will_change_on_plates: 0
  max_simultaneous_backdrop_filter: 1
  max_simultaneous_view_transition_names: 1
---

# DESIGN.md — CHAKARIN L. Design System Specification (v3.0.0)

Source of truth for `https://chakarin.pics`, synchronized with `src/app/layout.tsx`, `src/app/globals.css`, `src/components/*`, `src/app/about/AboutClient.tsx`, and `src/app/booth/page.tsx`.

Version 3 retires the v2 skeuomorphic Museum Walk (parquet floors, moldings, wooden frames, cotton matboards, Lenis scroll hijacking, `Inter`/`Newsreader` defaults) in favor of an **Archival Monograph + Darkroom Loupe** monochrome contract where **100% of chromatic energy belongs to the photographs**.

---

## 1. Identity & Editorial Invariants

- **Primary Signature:** `CHAKARIN L.` / `BeamingMotion` (`translate="no"` on both marks).
- **Photographer:** `จักริน ลิ้มป์อุดม` (`Chakarin Limudom`) — Thai spelling strictly preserves `ป์`.
- **Canonical Tagline:** `Photographer based in Bangkok`
- **Zero Gear-Bragging Invariant:** The portfolio speaks through the photographs, places, and scenes — never through hardware spec sheets. Zero mentions of camera brands, body models, lens models, sensor formats, megapixel counts, or equipment specification sections appear anywhere in gallery UI, `/about`, drawers, metadata, JSON-LD, `/llms.txt`, or Markdown endpoints.
- **Copyright Invariant:** `© 2026 Chakarin Limudom. All rights reserved.`
- **English-Only Lock (`6a73830`):** Shipped UI locks `<html lang="en">` with no `TH/EN` toggle in `TopNav` or `AtelierDrawer` (bilingual Thai artist biography remains on `/about`, and Thai spellings like `จักริน ลิ้มป์อุดม` / `ครบรอบ 50 ปี 6 ตุลา` stay preserved where authentic).
- **BrandMark (`src/components/BrandMark.tsx`):**
  - Primary wordmark: `CHAKARIN L.` (`font-sans font-bold tracking-[-0.025em] text-[#111110] leading-none`, `translate="no"`).
  - Hairline divider: `/` (`text-[#111110]/25`, `aria-hidden="true"`).
  - Editorial script: `BeamingMotion` (`font-serif italic font-normal text-[#595854] hover:text-[#111110]`, `translate="no"`), collapsing below `lg` (`collapseSecondary`) and omitted in compact drawers (`alwaysCollapseSecondary`).

---

## 2. Monochrome Token Contract (`src/app/globals.css`)

Chrome stays strictly neutral across both daylight paper and darkroom surfaces. No colored decorative borders, gradients, or status dots compete with the photographs.

### 2.1 Archival Monograph Paper (`/`, `/about`, `TopNav`, `AtelierDrawer`, `SiteFooter`, `NotFoundClient`)

Gallery routes lock pre-paint to light paper (`data-theme="light"`, `color-scheme: light`, viewport `themeColor: "#F8F8F6"`).

| Token | Value | Role |
|---|---|---|
| `--background` | `#F8F8F6` | Primary archival paper ground & viewport `themeColor` |
| `--foreground` | `#111110` | Primary carbon ink, active pill fill, headlines |
| `--surface` | `#FFFFFF` | Grouped utility pills & subtle interactive controls |
| `--surface-muted` | `#EFEFE9` | Segmented control tracks, drawer inset rows, skeleton placeholders |
| `--border` | `oklch(0 0 0 / 0.09)` | Primary pure-alpha `1px` hairlines & `.plate-edge` outline |
| `--border-subtle` | `oklch(0 0 0 / 0.06)` | Secondary inset dividers & mobile category strip border |
| `--muted` / `--muted-ink` | `#595854` | Secondary labels, captions, colophon metadata (`6.70:1` on `#F8F8F6`) |
| `--accent-editorial` | `#9E4F00` | WCAG AA burnt-ochre accent for `:focus-visible`, `caret-color`, copied confirmation |
| `::selection` | `#111110` / `#F8F8F6` | High-contrast inverted carbon selection |

### 2.2 Darkroom Loupe & Photobooth (`PhotoModal`, `/booth`, `HostSettingsDrawer`)

| Token | Value | Role |
|---|---|---|
| `--darkroom-bg` | `#0D0D0C` | Full-stage Darkroom Loupe ground & backdrop (`rgba(13, 13, 12, 0.98)`) |
| `--darkroom-surface` | `#161615` | 70/30 Split Frame Notes Rail & mobile darkroom bottom sheet |
| `--darkroom-elevated` | `#222220` | Interactive darkroom control pills & secondary rows |
| `--darkroom-ink` | `#F2F2EE` | Primary silver-paper ink on darkroom surfaces |
| `--darkroom-muted` | `#8E8D88` | Frame metadata labels, inactive ticks, secondary notes |
| `--darkroom-border` | `oklch(1 0 0 / 0.1)` | Pure-alpha `1px` darkroom hairlines & `.plate-edge-dark` outline |
| `--darkroom-accent` | `#E59838` | Viewfinder tungsten-amber active dial tick & darkroom `:focus-visible` ring |

### 2.3 Unframed Plate Geometry

- **Zero Radius:** Every photograph renders with `0px` sharp corners (`rounded-none`).
- **Pure-Alpha Edge:** `.plate-edge` (`outline: 1px solid oklch(0 0 0 / 0.09); outline-offset: -1px;`) on light paper and `.plate-edge-dark` (`outline: 1px solid oklch(1 0 0 / 0.1); outline-offset: -1px;`) inside the Darkroom Loupe cleanly separate highlights from paper without shadows, bevels, or frames.
- **Zero Framing Slop:** Zero wooden frames, zero passe-partout matboards, zero hanging wires, zero drop shadows on plates, zero `PLATE XX` wall plaques, zero hardware badge spam.

---

## 3. Thai-First Editorial Typography

All **4 Google font families** are **SIL OFL 1.1**, self-hosted via `next/font/google` in `src/app/layout.tsx` with `display: "swap"` and mapped onto **3 CSS font tokens** (`--font-sans`, `--font-serif`, `--font-mono`):

| Token | Stack | Subsets / Weights | Usage |
|---|---|---|---|
| `--font-sans` | `Schibsted Grotesk`, `Anuphan`, sans-serif | Latin + Thai | Primary UI chrome, headings, prose, captions |
| `--font-serif` | `Instrument Serif`, `Anuphan`, Georgia, serif | Latin (`400` normal/italic); Thai falls back to Anuphan | `BeamingMotion` wordmark script, chapter titles, editorial accents |
| `--font-mono` | `JetBrains Mono`, `Anuphan`, monospace | Latin + Thai fallback | Strictly tabular frame counters (`04 / 71`), exposure notes, dates, colophon codes — never prose decoration |

**Typographic Floor (`better-typography`):**
- Fluid root scale: `html { font-size: clamp(100%, 0.95rem + 0.35vw, 112.5%); }` with root-only `-webkit-font-smoothing: antialiased` and `text-rendering: optimizeLegibility`.
- Body line-height `1.6–1.65`, headings `1.15–1.25` (unitless), prose measure capped at `62–65ch`, `text-pretty` on paragraphs, `text-balance` on display headings.
- `font-variant-numeric: tabular-nums` (`tabular-nums`) on all counters, dates, and exposure readouts.
- `text-underline-position: from-font` and `text-decoration-thickness: from-font` on links.
- Weight `400`–`700` only (never `font-black`, never `font-light` below `18px`, never synthetic weights on `Instrument Serif`).
- Zero `user-select: none` on text containers or page roots (reserved strictly for `.photo-shield` and protected `<img>`).

---

## 4. `transitions.dev` Motion Scale & View Transitions

Canonical motion tokens live in `:root` (`src/app/globals.css`) and honor `@media (prefers-reduced-motion: reduce)`:

| Token | Value | Usage |
|---|---|---|
| `--t-duration-stagger` | `40ms` | Per-item micro stagger |
| `--t-duration-micro` | `80ms` | Checkmark path-draw beat, intent delay |
| `--t-duration-quick` | `150ms` | Modal close, text swap, hover tint, button press |
| `--t-duration-fast` | `250ms` | Sliding segmented pill (`16-tabs-sliding`), modal open, counter roll |
| `--t-duration-medium` | `350ms` | Panel / inspection rail close |
| `--t-duration-slow` | `400ms` | Panel / inspection rail / drawer open |
| `--t-duration-very-slow` | `500ms` | Emphasis confirmation states |
| `--t-ease-smooth-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Default UI motion, pill slide, modal open/close, view transitions |
| `--t-ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | Side drawer & mobile darkroom bottom sheet travel |

**Implemented `transitions.dev` Primitives:**
- **Sliding Segmented Control (`16-tabs-sliding`):** `.t-tabs` / `.t-tab` / `.t-tabs-pill` in `TopNav` (Category filter only). Initial mount, font load, and resize snap with `transition: none` + reflow so the pill never flies in on first paint.
- **Success Check (`10-success-check`):** `.t-check-draw` stroke-draw confirmation (`250ms`, `80ms` beat) on email/link copy actions (`aria-live="polite"`).
- **Subtle Number Roll (`36-number-subtle-change`):** `.t-number-roll` (`tabular-nums`) for Darkroom Loupe frame counters (`0ms` instant stepping on rapid keyboard repeat).
- **Modal Open/Close Asymmetry (`06-modal`):** `250ms` open from `scale(0.96)` (`@starting-style`) → `150ms` quiet close.
- **Single-Plate View Transition:** Progressive `document.startViewTransition()` on strictly `<= 1` named element (`view-transition-name: active-plate`, `240ms var(--t-ease-smooth-out)`), bypassed when `document.hidden` or under `prefers-reduced-motion: reduce`.

---

## 5. WebKit 120Hz ProMotion & Chromium GPU Budget

1. **Native 120Hz Scroll:** `<SmoothScroll>` (Lenis) is completely removed from `src/app/layout.tsx`. iOS ProMotion and desktop browsers scroll natively with zero JS wheel interception or idle rAF loops.
2. **Zero `mix-blend-mode` on Galleries:** Eliminates WebKit offscreen backdrop readbacks during scroll.
3. **Zero Persistent `will-change` on Grid Items:** Keeps GPU tile VRAM flat across all 71 plates.
4. **Backdrop-Filter Budget (`0–1`):** Normal gallery scrolling runs with **0** `backdrop-filter` surfaces (solid `#F8F8F6/94` sticky header). At most 1 light `blur(4px)` backdrop activates when `AtelierDrawer` is open; `PhotoModal` uses solid `rgba(13, 13, 12, 0.98)`.
5. **Viewport Culling:** `.content-auto` (`content-visibility: auto; contain-intrinsic-size: auto 480px;`) isolates off-screen Monograph chapters.
6. **Single-Plate View Transition Cap:** Never assign `view-transition-name` to multiple grid items simultaneously (`<= 1` `active-plate`).

---

## 6. Native `<dialog>` Top-Layer Architecture

All modals and drawers (`PhotoModal`, `AtelierDrawer`, `HostSettingsDrawer`) use native `<dialog>.showModal()`:
- **Zero Redundant ARIA / Zero Body Lock:** No `role="dialog"`, no `aria-modal`, no `document.body.style.overflow = "hidden"`.
- **Light-Dismiss + Fallback:** Declare `closedby="any"` and attach a progressive-enhancement `pointerdown`/`pointerup` bounding-rect listener whenever `!("closedBy" in HTMLDialogElement.prototype)`.
- **Scroll Containment:** `overscroll-behavior: contain` on `<dialog:modal>`, `dialog::backdrop`, and inner `<aside>` scroll containers; `100svh` for drawers, `100dvh` for the Darkroom Loupe.

---

## 7. Core Component Surfaces

1. **`TopNav` (`src/components/TopNav.tsx`):** Whisper-thin monochrome header (`48px` mobile + `36px` mobile category strip `<10%` viewport; `52px` desktop `<6%` viewport). Left `BrandMark` (scroll-to-top `<button>`), center sliding Category Segmented Control (`All | Personal | TU Photo | PSC.TU`), right Menu drawer button (`AtelierDrawer`). No Contact/Index view switcher and no `TH/EN` toggle.
2. **`EditorialPhotobook` (`src/components/EditorialPhotobook.tsx`) & `InteractivePrintCard`:** Single-mode **Monograph / Editorial Collage** engine displaying all **71 plates** (`29 personal / 19 tu-photo / 23 psctu`, `39L / 32P`) grouped by narrative series with balanced columns and 2 curated Instagram embeds.
3. **`PhotoModal` (`src/components/PhotoModal.tsx`):** Darkroom Loupe featuring desktop 70/30 Split Frame Notes Rail (`I`), mobile darkroom bottom sheet (`< lg`), single keyboard-accessible range scrubber layered over decorative tick marks with tungsten `#E59838` active marker, pinch/double-tap zoom, swipe-down dismiss, history back-button sync, and `.photo-shield`.
4. **`AtelierDrawer`, `SiteFooter`, `/about`, `/now`, `NotFoundClient`:** Monochrome paper surfaces (`#F8F8F6`), inset grouped drawer rows, sharp `0px` `.plate-edge` portrait on `/about`, links to `/now`, `/booth` (`Photo Booth`), and `/resume.pdf`, and runtime-obfuscated email reveal + animated check copy.
5. **Darkroom Photobooth (`/booth`, `/p/[code]`):** Eco-standby kiosk (browser webcam tracks active only during capture), 4-phase flow, `HostSettingsDrawer`, offline retry queue, and QR / AirDrop handoff.

---

## 8. Anti-Slop, Copy & Privacy Guardrails

- **No-AI-Slop Voice:** Preserve Chakarin's direct, personal Thai/English voice. Zero uppercase eyebrows above headings, zero decorative status dots, zero em-dash rhythm crutches in short copy, zero synthetic curatorial clichés, zero fabricated counts in nav/footer.
- **Zero Camera/Gear Slop:** Zero mentions of camera brands, body models, lens models, sensor formats, megapixel specs, or equipment blocks anywhere across the portfolio, metadata, JSON-LD, `/llms.txt`, `/md`, or `DESIGN.md`. Keep frame details focused on Title, Series, Location, Date, and quiet secondary exposure notes.
- **Brand & Cultural Hygiene:** Strictly `จักริน ลิ้มป์อุดม`, `Photographer based in Bangkok`, Gregorian year `2026` (no Thai numerals `๐-๙` or Buddhist Era years in archive metadata). Never mention `'Faculty of Political Science'`, birthdays, phone numbers, or retired countdown dates in rendered UI.
- **Email Anti-Harvesting:** `hello@chakarin.pics` never appears in raw SSR HTML, RSC payloads, or client bundles; it is decoded strictly on click via `getContactEmail()` in `src/config/gallery.ts`.
- **Archival Image Hygiene:** Zero EXIF/IPTC/XMP/GPS PII on public images; `.photo-shield`, drag/context-menu deterrence, and `@media print` copyright notice preserved globally.

---

## 9. Design System Lineage & Restraint

This system synthesizes proven public design principles without mixing conflicting visual densities:

- **Apple Human Interface Guidelines (Primary Spatial & Hierarchy Model):** Content-first clarity, generous whitespace (`#F8F8F6` archival paper), restrained monochrome chrome, and clear visual hierarchy so 100% of chromatic energy belongs to the photographs.
- **Microsoft Fluent 2 (Spacing & Interaction Model):** Strict `4px` base spacing rhythm, predictable component states (`hover`, `active`, `:focus-visible`), and clean segmented/drawer ergonomics.
- **IBM Carbon (Reference Principle for Tabular Metadata Only):** Scoped strictly to structured metadata tables and colophon rows (such as frame notes) without mixing tabular grid density into the Monograph / Editorial Collage.

---

## 10. Spacing, Grid, Radius, Elevation & Responsive Breakpoints

| Category | Token / Value | Usage |
|---|---|---|
| **Base Spacing Unit** | `4px` (`0.25rem`) | All padding, gaps, and margins follow `4px` multiples (`4, 8, 12, 16, 24, 32, 48, 64px`) |
| **Plate Radius** | `0px` (`rounded-none`) | Unframed photographs and portrait plates on `/`, `/about`, and Darkroom Loupe |
| **Control Radius** | `9999px` (`rounded-full`) / `12px` | Segmented pills (`.t-tabs`), utility buttons, and drawer/sheet corners |
| **Plate Elevation** | `0` drop shadows | Replaced by pure-alpha `1px` `.plate-edge` (`oklch(0 0 0 / 0.09)`) and `.plate-edge-dark` (`oklch(1 0 0 / 0.1)`) |
| **Breakpoints** | `sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`, `2xl: 1536px` | Tailwind v4 defaults; `< lg` uses mobile category strip + bottom sheet, `>= lg` uses 70/30 Split Frame Notes Rail |
| **Header Budget** | `48px` + `36px` mobile / `52px` desktop | Keeps sticky chrome under `<10%` mobile and `<6%` desktop viewport height |
