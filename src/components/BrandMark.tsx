"use client";

import { useLanguage } from "@/context/LanguageContext";

interface BrandMarkProps {
  showSubtitle?: boolean;
  className?: string;
  isCenter?: boolean;
  centerFactor?: number;
  collapseSecondary?: boolean;
  alwaysCollapseSecondary?: boolean;
}

export default function BrandMark({
  showSubtitle = false,
  className = "",
  isCenter = false,
  centerFactor,
  collapseSecondary = false,
  alwaysCollapseSecondary = false,
}: BrandMarkProps) {
  const { t } = useLanguage();

  const factor =
    centerFactor !== undefined
      ? Math.min(Math.max(centerFactor, 0), 1)
      : isCenter
        ? 1
        : 0;

  const subtitleOpacity = Math.max(0, (factor - 0.4) / 0.6);

  return (
    <div
      className={`flex flex-col ${
        factor > 0.6 ? "items-center text-center" : "items-start text-left"
      } w-fit ${className}`}
    >
      {/* Architectural Wordmark: CHAKARIN L. paired with italic Instrument Serif BeamingMotion */}
      <div className="inline-flex items-baseline gap-2 whitespace-nowrap">
        <span
          translate="no"
          className="font-sans text-[15px] sm:text-[16px] md:text-[17px] font-bold tracking-[-0.025em] text-[#111110] leading-none shrink-0"
        >
          CHAKARIN L.
        </span>

        {!alwaysCollapseSecondary && (
          <div
            className={`inline-flex items-baseline gap-2 overflow-hidden transition-[max-width,opacity] duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              collapseSecondary
                ? "max-w-0 opacity-0 lg:max-w-[220px] lg:opacity-100"
                : "max-w-[220px] opacity-100"
            }`}
          >
            <span
              className="text-[#111110]/25 text-[13px] font-normal leading-none"
              aria-hidden="true"
            >
              /
            </span>
            <span
              translate="no"
              className="font-serif italic font-normal text-[17px] sm:text-[18px] md:text-[19px] text-[#595854] hover:text-[#111110] transition-colors duration-[150ms] leading-none shrink-0"
            >
              BeamingMotion
            </span>
          </div>
        )}
      </div>

      {showSubtitle && (
        <div
          style={{
            opacity: subtitleOpacity,
            maxHeight: subtitleOpacity > 0 ? "22px" : "0px",
            maxWidth: subtitleOpacity > 0 ? "380px" : "0px",
            marginTop: subtitleOpacity > 0 ? "4px" : "0px",
            overflow: "hidden",
            pointerEvents: subtitleOpacity > 0 ? "auto" : "none",
          }}
          className="flex items-center justify-center font-sans text-xs tracking-[0.06em] text-[#595854] transition-[max-height,max-width,margin-top,opacity] duration-[200ms] whitespace-nowrap"
        >
          <span>{t("tagline")}</span>
        </div>
      )}
    </div>
  );
}
