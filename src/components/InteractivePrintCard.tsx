"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import { galleryPlaceholder } from "@/utils/galleryPlaceholder";
import { PhotoItem } from "@/config/gallery";
import { triggerHaptic } from "@/utils/haptics";
import { useLanguage } from "@/context/LanguageContext";

export type PrintCardVariant =
  | "hero"
  | "monumental"
  | "diptych"
  | "solo"
  | "contact"
  | "masonry";

export interface InteractivePrintCardProps {
  photo: PhotoItem;
  priority?: boolean;
  variant?: PrintCardVariant;
  showCaption?: boolean;
  onClick?: () => void;
  onSelect?: () => void;
  className?: string;
}

const VARIANT_SIZES: Record<PrintCardVariant, string> = {
  hero: "(max-width: 640px) 100vw, (max-width: 1280px) 92vw, 1120px",
  monumental: "(max-width: 640px) 100vw, (max-width: 1280px) 88vw, 1024px",
  diptych: "(max-width: 768px) 100vw, (max-width: 1280px) 48vw, 580px",
  solo: "(max-width: 640px) 100vw, (max-width: 1024px) 75vw, 768px",
  contact: "(max-width: 640px) 48vw, (max-width: 1024px) 32vw, 24vw",
  masonry: "(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw",
};

export default function InteractivePrintCard({
  photo,
  priority = false,
  variant = "solo",
  showCaption = false,
  onClick,
  onSelect,
  className = "",
}: InteractivePrintCardProps) {
  const { lang } = useLanguage();

  const handleClick = () => {
    triggerHaptic("light");
    if (onClick) {
      onClick();
    } else if (onSelect) {
      onSelect();
    }
  };

  const width = photo.width || (photo.orientation === "portrait" ? 1600 : 2400);
  const height = photo.height || (photo.orientation === "portrait" ? 2400 : 1600);
  const ratio = width / height;
  const aspectRatio = `${width} / ${height}`;

  const displayTitle =
    lang === "th" && photo.titleTh ? photo.titleTh : photo.title || photo.alt;
  const displaySeries =
    lang === "th" && photo.seriesTh ? photo.seriesTh : photo.series;
  const displayLocation =
    lang === "th" && photo.specs.locationTh
      ? photo.specs.locationTh
      : photo.specs.location;

  // Keep monumental & hero prints strictly uncropped within a single viewport height
  let figureMaxWidth: string | undefined;
  if (variant === "hero") {
    figureMaxWidth = `min(100%, calc(76svh * ${ratio.toFixed(4)}))`;
  } else if (variant === "monumental") {
    figureMaxWidth = `min(100%, calc(82svh * ${ratio.toFixed(4)}))`;
  } else if (variant === "solo" && photo.orientation === "portrait") {
    figureMaxWidth = `min(100%, calc(78svh * ${ratio.toFixed(4)}))`;
  }

  const buttonStyle: CSSProperties = {
    aspectRatio,
  };

  const hoverMeta = displayLocation || (photo.specs.year ? String(photo.specs.year) : "");
  const buttonAriaLabel = hoverMeta
    ? `${displayTitle} — ${displaySeries}, ${hoverMeta}`
    : `${displayTitle} — ${displaySeries}`;

  return (
    <figure
      style={figureMaxWidth ? { maxWidth: figureMaxWidth } : undefined}
      className={`m-0 w-full ${figureMaxWidth ? "mx-auto" : ""} ${className}`}
    >
      <button
        type="button"
        onClick={handleClick}
        aria-label={buttonAriaLabel}
        data-figma-photo="true"
        data-photo-id={photo.id}
        data-photo-series={photo.series}
        data-photo-specs={`${photo.series} · ${photo.specs.location}`}
        style={buttonStyle}
        className="plate-card relative block w-full rounded-none bg-[#EAEAE4] cursor-zoom-in p-0 border-0 text-left focus-visible:outline-offset-[-2px]"
      >
        <span
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="plate-edge relative block w-full rounded-none select-none"
        >
          <Image
            src={photo.src}
            placeholder={galleryPlaceholder(photo.src)}
            alt={photo.alt}
            width={width}
            height={height}
            sizes={VARIANT_SIZES[variant]}
            preload={priority}
            loading="eager"
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            draggable={false}
            data-protected="true"
            style={{ aspectRatio }}
            className="block w-full h-auto object-cover rounded-none select-none pointer-events-none"
          />

          <span
            className="photo-shield block cursor-zoom-in"
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDragStart={(e) => e.preventDefault()}
            aria-hidden="true"
          />

          {variant === "masonry" && (
            <span className="plate-hover-overlay" aria-hidden="true">
              <span className="plate-hover-line plate-hover-line--1 font-sans text-[12px] font-medium text-[#F8F8F6] leading-snug">
                {displaySeries}
              </span>
              {(displayLocation || photo.specs.year) && (
                <span className="plate-hover-line plate-hover-line--2 font-mono text-[10px] tracking-[0.04em] text-[#F2F2EE]/75 leading-snug mt-0.5">
                  {displayLocation || photo.specs.year}
                </span>
              )}
            </span>
          )}
        </span>
      </button>

      {showCaption && (
        <figcaption className="mt-2.5 px-4 sm:px-0 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-left">
          <span className="font-sans text-[13px] font-medium text-[#111110] leading-snug">
            {displayTitle}
          </span>
          {displayLocation && (
            <span className="font-sans text-xs text-[#595854] leading-snug">
              {displayLocation}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}
