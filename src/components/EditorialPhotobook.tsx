"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PhotoItem } from "@/config/gallery";
import InstagramEmbed from "@/components/InstagramEmbed";
import InteractivePrintCard from "@/components/InteractivePrintCard";
import { triggerHaptic } from "@/utils/haptics";
import { useLanguage } from "@/context/LanguageContext";

export type GalleryViewMode = "monograph";

export interface EditorialPhotobookProps {
  items: PhotoItem[];
  activeSection: string;
  onSelectPhoto?: (item: PhotoItem) => void;
  onSelectSection?: (sectionId: string) => void;
  isModalOpen?: boolean;
  transitioningPhotoId?: string | null;
}

export interface NarrativeChapter {
  key: string;
  slug: string;
  sectionId: PhotoItem["sectionId"];
  title: string;
  titleTh: string;
  location: string;
  locationTh: string;
  dateLabel: string;
  photos: PhotoItem[];
}

interface CuratedEmbed {
  id: string;
  postUrl: string;
  badgeLabel: string;
  subtitle: string;
  subtitleTh: string;
}

const CURATED_INSTAGRAM_EMBEDS = {
  oct6: {
    id: "ig-october-6-50th",
    postUrl: "https://www.instagram.com/p/DeooobFH8Nc/",
    badgeLabel: "TU PHOTO × @6tula2519",
    subtitle: "50th Anniversary of October 6",
    subtitleTh: "ครบรอบ 50 ปี 6 ตุลา",
  },
  orientation: {
    id: "ig-tu-orientation",
    postUrl: "https://www.instagram.com/p/DcbOhDcmWNE/",
    badgeLabel: "TU PHOTO",
    subtitle: "TU Orientation · Official Instagram",
    subtitleTh: "งานปฐมนิเทศ มธ. · Instagram",
  },
} as const satisfies Record<string, CuratedEmbed>;

// Authentic narrative chapter sequence across Chakarin's archive
const SERIES_NARRATIVE_ORDER: readonly string[] = [
  // Personal — Railway, Marsh, Cavern, Coast & Bangkok
  "Southern Express 2026",
  "Khao Sam Roi Yot 2026",
  "Hua Hin Cavern 2026",
  "Hua Hin Coast 2026",
  "Judy's Trip 2026",
  "Private Party 2026",
  // TU Photo — October 6th Documentary & Ratchaburi Field Trip
  "50th Anniversary of Oct 6",
  "Suan Phueng Field Trip 2026",
  // PSC.TU — Campus Architecture, Assembly & Stage
  "MCSD'26",
  "RW'26",
  "SD3000 For Good 2026",
  "Polsci Music FirstM33t 2026",
  "PSC.TU Hua Hin 2026",
  "Singha Daeng Merit 2026",
  "The Finale of MCSD'26",
];

function slugifySeries(name: string): string {
  return (
    "chapter-" +
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
  );
}

function summarizeChapterLocation(photos: PhotoItem[], lang: "en" | "th"): string {
  const unique = new Set<string>();
  for (const photo of photos) {
    const loc =
      lang === "th" && photo.specs.locationTh
        ? photo.specs.locationTh
        : photo.specs.location;
    if (loc) unique.add(loc);
  }
  const values = Array.from(unique);
  if (values.length === 0) return "";
  if (values.length === 1) return values[0];
  // Extract concise province/district anchors when a journey spans multiple stops
  const first = values[0].split(",")[0].split("·")[0].trim();
  const last = values[values.length - 1].split(",")[0].split("·")[0].trim();
  if (first === last) return values[0];
  return `${first} – ${last}`;
}

function summarizeChapterDate(photos: PhotoItem[]): string {
  const dates = Array.from(
    new Set(
      photos
        .map((p) => p.specs.shootDate || String(p.specs.year))
        .filter(Boolean)
    )
  ).sort();
  if (dates.length === 0) return "2026";
  if (dates.length === 1) return dates[0];
  return `${dates[0]} – ${dates[dates.length - 1]}`;
}

export function groupPhotosBySeries(items: PhotoItem[]): NarrativeChapter[] {
  const grouped = new Map<string, PhotoItem[]>();

  for (const item of items) {
    const key = item.series || item.sectionId;
    const bucket = grouped.get(key);
    if (bucket) {
      bucket.push(item);
    } else {
      grouped.set(key, [item]);
    }
  }

  const orderedKeys = Array.from(grouped.keys()).sort((a, b) => {
    const idxA = SERIES_NARRATIVE_ORDER.indexOf(a);
    const idxB = SERIES_NARRATIVE_ORDER.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return 0;
  });

  return orderedKeys.map((key) => {
    const photos = grouped.get(key)!;
    const lead = photos[0];
    return {
      key,
      slug: slugifySeries(key),
      sectionId: lead.sectionId,
      title: lead.series,
      titleTh: lead.seriesTh || lead.series,
      location: summarizeChapterLocation(photos, "en"),
      locationTh: summarizeChapterLocation(photos, "th"),
      dateLabel: summarizeChapterDate(photos),
      photos,
    };
  });
}

export function orderPhotosByNarrative(items: PhotoItem[]): PhotoItem[] {
  return groupPhotosBySeries(items).flatMap((chapter) => chapter.photos);
}

export default function EditorialPhotobook({
  items,
  activeSection,
  onSelectPhoto,
  onSelectSection,
  isModalOpen = false,
  transitioningPhotoId = null,
}: EditorialPhotobookProps) {
  const { lang } = useLanguage();

  const [shuffleSeed, setShuffleSeed] = useState<number | null>(null);
  const [colCount, setColCount] = useState(4);
  useEffect(() => {
    const id = window.setTimeout(() => {
      setShuffleSeed(Math.floor(Math.random() * 1_000_000_000) + 1);
    }, 0);
    const syncCols = () => {
      if (window.innerWidth < 768) setColCount(2);
      else if (window.innerWidth < 1280) setColCount(3);
      else setColCount(4);
    };
    const colTimer = window.setTimeout(syncCols, 0);
    window.addEventListener("resize", syncCols);
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(colTimer);
      window.removeEventListener("resize", syncCols);
    };
  }, []);

  const chapters = useMemo(() => groupPhotosBySeries(items), [items]);
  const orderedItems = useMemo(
    () => chapters.flatMap((c) => c.photos),
    [chapters]
  );

  const collage = useMemo(() => {
    const roundRobin: PhotoItem[] = [];
    let i = 0;
    while (chapters.some((c) => i < c.photos.length)) {
      for (const c of chapters) {
        if (i < c.photos.length) roundRobin.push(c.photos[i]);
      }
      i += 1;
    }

    const portraits = roundRobin.filter((p) => p.orientation === "portrait");
    const landscapes = roundRobin.filter((p) => p.orientation !== "portrait");

    if (shuffleSeed !== null) {
      let seed = shuffleSeed >>> 0;
      const nextRand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (const arr of [portraits, landscapes]) {
        for (let k = arr.length - 1; k > 0; k--) {
          const j = Math.floor(nextRand() * (k + 1));
          [arr[k], arr[j]] = [arr[j], arr[k]];
        }
      }
    }
    const interleaved: PhotoItem[] = [];
    let pi = 0;
    let li = 0;
    while (pi < portraits.length || li < landscapes.length) {
      if (pi < portraits.length) interleaved.push(portraits[pi++]);
      if (li < landscapes.length) interleaved.push(landscapes[li++]);
    }

    // Guarantee staggered P/L column tops across 4 CSS columns
    const n = interleaved.length;
    if (n >= 8 && portraits.length >= 2 && landscapes.length >= 2) {
      const colStarts = [0, Math.floor(n / 4), Math.floor(n / 2), Math.floor((3 * n) / 4)];
      for (let c = 0; c < colStarts.length; c++) {
        const idx = colStarts[c];
        const wantPortrait = c % 2 === 0;
        const isPortrait = interleaved[idx]?.orientation === "portrait";
        if (isPortrait !== wantPortrait) {
          const swapIdx = interleaved.findIndex(
            (p, j) =>
              !colStarts.includes(j) &&
              (p.orientation === "portrait") === wantPortrait
          );
          if (swapIdx !== -1) {
            [interleaved[idx], interleaved[swapIdx]] = [
              interleaved[swapIdx],
              interleaved[idx],
            ];
          }
        }
      }
    }

    return interleaved;
  }, [chapters, shuffleSeed]);

  const balancedColumns = useMemo(() => {
    const cols: PhotoItem[][] = Array.from({ length: colCount }, () => []);
    const heights = new Array<number>(colCount).fill(0);
    for (const photo of collage) {
      let minIdx = 0;
      for (let i = 1; i < colCount; i++) {
        if (heights[i] < heights[minIdx]) minIdx = i;
      }
      cols[minIdx].push(photo);
      const ratio = photo.width > 0 ? photo.height / photo.width : 1;
      heights[minIdx] += ratio + 0.04;
    }
    return cols;
  }, [collage, colCount]);

  const includeInstagramFeatures =
    activeSection === "all" || activeSection === "tu-photo";

  const instagramHostChapterKey = useMemo(() => {
    if (!includeInstagramFeatures) return null;
    const oct6 = chapters.find((c) => c.key === "50th Anniversary of Oct 6");
    if (oct6) return oct6.key;
    const firstTuPhoto = chapters.find((c) => c.sectionId === "tu-photo");
    return firstTuPhoto ? firstTuPhoto.key : null;
  }, [chapters, includeInstagramFeatures]);

  // Empty state guard
  if (orderedItems.length === 0) {
    return (
      <div
        id="photos-archive"
        data-view-mode="monograph"
        className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-24 text-center"
      >
        <p className="font-serif text-2xl text-[#111110]">
          {lang === "th"
            ? "ไม่พบภาพถ่ายในหมวดหมู่นี้"
            : "No plates in this selection"}
        </p>
        {onSelectSection && activeSection !== "all" && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              onSelectSection("all");
            }}
            className="mt-6 inline-flex items-center px-4 py-2 border border-black/15 text-xs font-mono text-[#111110] hover:bg-[#111110] hover:text-[#F8F8F6] transition-colors duration-150 cursor-pointer"
          >
            {lang === "th" ? "ดูภาพทั้งหมด" : "Return to all archive"}
          </button>
        )}
      </div>
    );
  }

  // =========================================================================
  // MODE 1: MONOGRAPH PHOTOBOOK STREAM (Default)
  // =========================================================================
  return (
    <div id="photos-archive" data-view-mode="monograph" className="w-full">
      <div className="w-full max-w-[1600px] mx-auto px-2 sm:px-4 lg:px-6 pt-2 sm:pt-4 pb-16 sm:pb-24">
        <header className="min-h-[36svh] sm:min-h-[40svh] flex flex-col items-center justify-center text-center max-w-3xl mx-auto px-4 py-8">
          <p className="font-serif text-[44px] sm:text-[60px] lg:text-[72px] font-normal tracking-[-0.03em] leading-[1.02] text-[#111110]">
            Chakarin Limudom
          </p>
          <p className="font-sans text-sm sm:text-base font-normal tracking-[-0.005em] text-[#595854] mt-3 max-w-md leading-relaxed text-pretty">
            Documentary, street, and everyday light in Bangkok.
          </p>
          <Link
            href="/about"
            onClick={() => triggerHaptic("light")}
            className="group mt-5 inline-flex items-center gap-2 rounded-full border border-black/[0.12] bg-white px-4 py-2 font-sans text-[13px] font-medium text-[#111110] transition-[background-color,color,border-color,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#111110] hover:text-[#F8F8F6] hover:border-[#111110] active:scale-[0.96] motion-reduce:transition-none motion-reduce:transform-none"
          >
            <span>About me</span>
            <ArrowRight
              className="w-3.5 h-3.5 transition-transform duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:transform-none"
              aria-hidden="true"
            />
          </Link>
        </header>

        <div className="flex gap-2 sm:gap-3 items-start">
          {balancedColumns.map((col, colIdx) => (
            <div key={colIdx} className="flex-1 min-w-0 flex flex-col gap-2 sm:gap-3">
              {col.map((photo, idx) => (
                <div key={photo.id} className="masonry-item !mb-0">
                  <InteractivePrintCard
                    photo={photo}
                    variant="masonry"
                    showCaption={false}
                    priority={colIdx < 4 && idx === 0}
                    isTransitioning={
                      !isModalOpen && transitioningPhotoId === photo.id
                    }
                    onSelect={() => onSelectPhoto?.(photo)}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>

        {instagramHostChapterKey && (
          <section className="content-auto">
              {/* Official Curated Instagram Documentary Row (1 instance each, strictly inside TU Photo / All Monograph) */}
              {(
                <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-10 mt-10 sm:mt-16">
                  <div className="border-t border-black/[0.08] pt-8 sm:pt-10">
                    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-6">
                      <h3
                        className={`${
                          lang === "th"
                            ? "font-sans text-lg sm:text-xl font-medium"
                            : "font-serif text-xl sm:text-2xl font-normal"
                        } text-[#111110]`}
                      >
                        {lang === "th"
                          ? "บันทึกเผยแพร่บน Instagram"
                          : "Published on Instagram"}
                      </h3>
                      <span className="font-mono text-xs text-[#595854]">
                        TU PHOTO · @beamingmotion
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-start">
                      <InstagramEmbed
                        postUrl={CURATED_INSTAGRAM_EMBEDS.oct6.postUrl}
                        badgeLabel={CURATED_INSTAGRAM_EMBEDS.oct6.badgeLabel}
                        subtitle={CURATED_INSTAGRAM_EMBEDS.oct6.subtitle}
                        subtitleTh={CURATED_INSTAGRAM_EMBEDS.oct6.subtitleTh}
                        variant="grid"
                      />
                      <InstagramEmbed
                        postUrl={CURATED_INSTAGRAM_EMBEDS.orientation.postUrl}
                        badgeLabel={
                          CURATED_INSTAGRAM_EMBEDS.orientation.badgeLabel
                        }
                        subtitle={CURATED_INSTAGRAM_EMBEDS.orientation.subtitle}
                        subtitleTh={
                          CURATED_INSTAGRAM_EMBEDS.orientation.subtitleTh
                        }
                        variant="grid"
                      />
                    </div>
                  </div>
                </div>
              )}
          </section>
        )}
      </div>
    </div>
  );
}
