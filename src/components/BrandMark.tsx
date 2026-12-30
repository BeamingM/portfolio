"use client";

interface BrandMarkProps {
  className?: string;
  collapseSecondary?: boolean;
  alwaysCollapseSecondary?: boolean;
}

export default function BrandMark({
  className = "",
  collapseSecondary = false,
  alwaysCollapseSecondary = false,
}: BrandMarkProps) {
  return (
    <span className={`inline-flex flex-col items-start text-left w-fit ${className}`}>
      {/* Architectural Wordmark: CHAKARIN L. paired with italic Instrument Serif BeamingMotion */}
      <span className="inline-flex items-baseline gap-2 whitespace-nowrap">
        <span
          translate="no"
          className="font-sans text-[15px] sm:text-[16px] md:text-[17px] font-bold tracking-[-0.025em] text-[#111110] leading-none shrink-0"
        >
          CHAKARIN L.
        </span>

        {!alwaysCollapseSecondary && (
          <span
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
          </span>
        )}
      </span>
    </span>
  );
}
