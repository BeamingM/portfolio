"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import BrandMark from "./BrandMark";
import { triggerHaptic } from "@/utils/haptics";
import { useLanguage } from "@/context/LanguageContext";
import { Menu } from "lucide-react";

export interface TopNavProps {
  onOpenAbout: () => void;
  onSelectSection?: (sectionId: string) => void;
  activeSection?: string;
  isDrawerOpen?: boolean;
}

interface SlidingOption<T extends string> {
  id: T;
  label: string;
}

function SlidingSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = "",
  tabClassName = "",
  syncKey = "",
}: {
  options: SlidingOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
  tabClassName?: string;
  syncKey?: string;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hasMountedRef = useRef(false);
  const prevSyncKeyRef = useRef(syncKey);

  const positionPill = useCallback((targetValue: T, animate: boolean) => {
    const pill = pillRef.current;
    const activeTab = tabRefs.current[targetValue];
    if (!pill || !activeTab) return;

    const left = activeTab.offsetLeft;
    const width = activeTab.offsetWidth;
    if (width <= 0) return;

    if (!animate) {
      const prevTransition = pill.style.transition;
      pill.style.transition = "none";
      pill.style.transform = `translateX(${left}px)`;
      pill.style.width = `${width}px`;
      pill.style.opacity = "1";
      void pill.offsetWidth;
      pill.style.transition = prevTransition;
    } else {
      pill.style.transform = `translateX(${left}px)`;
      pill.style.width = `${width}px`;
      pill.style.opacity = "1";
    }
  }, []);

  useLayoutEffect(() => {
    const syncChanged = prevSyncKeyRef.current !== syncKey;
    prevSyncKeyRef.current = syncKey;
    const shouldAnimate = hasMountedRef.current && !syncChanged;
    positionPill(value, shouldAnimate);
    hasMountedRef.current = true;
  }, [value, syncKey, positionPill]);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    const snap = () => positionPill(value, false);
    const rafId = window.requestAnimationFrame(snap);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(snap);
      ro.observe(bar);
    }
    window.addEventListener("resize", snap);

    let active = true;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (active) snap();
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", snap);
    };
  }, [value, syncKey, positionPill]);

  return (
    <div
      ref={barRef}
      role="group"
      aria-label={ariaLabel}
      className={`t-tabs border border-black/[0.06] ${className}`}
    >
      <span
        ref={pillRef}
        aria-hidden="true"
        className="t-tabs-pill opacity-0"
      />
      {options.map((opt) => {
        const isActive = value === opt.id;
        return (
          <button
            key={opt.id}
            ref={(el) => {
              tabRefs.current[opt.id] = el;
            }}
            type="button"
            aria-pressed={isActive}
            data-active={isActive ? "true" : "false"}
            data-section-tab={opt.id}
            onClick={() => {
              triggerHaptic("light");
              onChange(opt.id);
            }}
            className={`t-tab inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-xs font-medium leading-none active:scale-[0.97] ${tabClassName}`}
          >
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function TopNav({
  onOpenAbout,
  onSelectSection,
  activeSection = "all",
  isDrawerOpen = false,
}: TopNavProps) {
  const { lang } = useLanguage();
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const categoryOptions: SlidingOption<string>[] = [
    { id: "all", label: lang === "th" ? "ทั้งหมด" : "All" },
    { id: "personal", label: lang === "th" ? "ภาพส่วนตัว" : "Personal" },
    { id: "tu-photo", label: lang === "th" ? "กิจกรรม มธ." : "TU Photo" },
    { id: "psctu", label: "PSC.TU" },
  ];

  const isVisible = isScrolled || Boolean(isDrawerOpen);

  return (
    <header
      inert={!isVisible}
      className={`fixed top-0 inset-x-0 z-40 w-full pt-[env(safe-area-inset-top)] bg-[#F8F8F6]/94 border-b border-black/[0.08] transition-[opacity,transform] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none ${
        isVisible
          ? "opacity-100 translate-y-0 pointer-events-auto"
          : "opacity-0 -translate-y-2 pointer-events-none"
      }`}
    >
      {/* Primary Single-Row Bar (48px mobile / 52px desktop) */}
      <div className="relative max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 h-12 md:h-[52px] flex items-center justify-between gap-3">
        {/* Left: Persistent scroll-to-top button to preserve keyboard focus across scroll threshold */}
        <div className="shrink-0 min-w-0">
          <button
            type="button"
            className="cursor-pointer text-left bg-transparent border-0 p-0 py-1"
            onClick={() => {
              triggerHaptic("light");
              const reduced = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
              ).matches;
              window.scrollTo({
                top: 0,
                behavior: reduced ? "instant" : "smooth",
              });
            }}
          >
            <BrandMark collapseSecondary={true} />
            <span className="sr-only">
              {lang === "th" ? " — เลื่อนขึ้นด้านบน" : " — Scroll to top"}
            </span>
          </button>
        </div>

        {/* Center (Desktop >= md): Sliding Segmented Category Filter */}
        {onSelectSection && (
          <div className="hidden md:flex items-center justify-center md:absolute md:left-1/2 md:-translate-x-1/2">
            <SlidingSegmentedControl
              options={categoryOptions}
              value={activeSection}
              onChange={onSelectSection}
              ariaLabel={
                lang === "th" ? "กรองหมวดภาพถ่าย" : "Filter gallery series"
              }
              syncKey={lang}
              tabClassName="h-[28px] min-w-[82px] px-3"
            />
          </div>
        )}

        {/* Right: Unified Icon-Only Menu Trigger */}
        <div className="flex items-center shrink-0">
          <button
            onClick={() => {
              triggerHaptic("light");
              onOpenAbout();
            }}
            type="button"
            aria-expanded={isDrawerOpen}
            aria-controls="atelier-drawer"
            aria-label={lang === "th" ? "เปิดเมนู" : "Open menu"}
            className="inline-flex items-center justify-center size-11 rounded-full text-[#595854] hover:text-[#111110] hover:bg-black/[0.05] active:scale-[0.96] transition-[background-color,color,transform] duration-[150ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile Razor-Thin Sticky Horizontal Category Strip (36px) */}
      {onSelectSection && (
        <nav
          aria-label={
            lang === "th" ? "หมวดหมู่แกลเลอรี" : "Gallery categories"
          }
          className="md:hidden h-9 border-t border-black/[0.06] bg-[#F8F8F6]/96 px-3.5 flex items-center overflow-x-auto no-scrollbar"
        >
          <div className="flex items-center gap-2 min-w-max mx-auto">
            {categoryOptions.map((cat) => {
              const isActive = activeSection === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    triggerHaptic("light");
                    onSelectSection(cat.id);
                  }}
                  type="button"
                  aria-pressed={isActive}
                  data-mobile-section-tab={cat.id}
                  data-active={isActive ? "true" : "false"}
                  className={`relative h-9 min-w-[44px] px-2 inline-flex items-center justify-center text-xs font-sans whitespace-nowrap cursor-pointer transition-colors duration-[150ms] ${
                    isActive
                      ? "text-[#111110] font-semibold"
                      : "text-[#595854] font-normal hover:text-[#111110]"
                  }`}
                >
                  <span>{cat.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-1 bottom-0 h-[1.5px] bg-[#111110]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
