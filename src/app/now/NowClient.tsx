"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Menu } from "lucide-react";
import BrandMark from "@/components/BrandMark";
import SiteFooter from "@/components/SiteFooter";
import AtelierDrawer from "@/components/AtelierDrawer";
import { nowConfig, type NowItem } from "@/config/now";
import { triggerHaptic } from "@/utils/haptics";

export default function NowClient({ watchingItems }: { watchingItems: NowItem[] }) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [waves, setWaves] = useState(0);
  const [justWaved, setJustWaved] = useState(false);
  const waveResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let hydrateTimer: ReturnType<typeof setTimeout> | null = null;
    try {
      const saved = window.localStorage.getItem("chakarin_now_waves");
      if (saved) {
        const parsed = Number(saved);
        if (!Number.isNaN(parsed) && parsed > 0) {
          hydrateTimer = setTimeout(() => setWaves(parsed), 0);
        }
      }
    } catch {
      // Ignore storage errors
    }
    return () => {
      if (hydrateTimer) clearTimeout(hydrateTimer);
      if (waveResetTimerRef.current) clearTimeout(waveResetTimerRef.current);
    };
  }, []);

  const handleWave = () => {
    triggerHaptic("success");
    const next = waves + 1;
    setWaves(next);
    setJustWaved(true);
    try {
      window.localStorage.setItem("chakarin_now_waves", String(next));
    } catch {
      // Ignore storage errors
    }
    if (waveResetTimerRef.current) clearTimeout(waveResetTimerRef.current);
    waveResetTimerRef.current = setTimeout(() => setJustWaved(false), 1200);
  };

  return (
    <div className="relative min-h-screen bg-[#F8F8F6] text-[#111110] selection:bg-[#111110] selection:text-[#F8F8F6] flex flex-col">
      <header className="sticky top-0 z-40 w-full h-12 md:h-[52px] bg-[#F8F8F6]/94 border-b border-black/[0.08]">
        <div className="max-w-[1440px] mx-auto h-full px-3.5 sm:px-6 lg:px-10 flex items-center justify-between gap-2">
          <Link
            href="/"
            onClick={() => triggerHaptic("light")}
            className="inline-flex items-center gap-1.5 font-sans text-xs font-medium text-[#595854] hover:text-[#111110] transition-colors duration-[150ms] group cursor-pointer min-h-[40px] py-2 pr-1 shrink-0"
          >
            <ArrowLeft
              className="w-3.5 h-3.5 transition-transform duration-[150ms] group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Back to Gallery</span>
            <span className="sm:hidden">Gallery</span>
          </Link>

          <Link href="/" onClick={() => triggerHaptic("light")} className="cursor-pointer min-w-0">
            <BrandMark collapseSecondary={true} />
          </Link>

          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setIsDrawerOpen(true);
            }}
            aria-label="Open menu"
            aria-expanded={isDrawerOpen}
            aria-controls="atelier-drawer"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full text-[#595854] hover:text-[#111110] hover:bg-black/[0.05] transition-colors duration-[150ms] cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-[960px] mx-auto px-5 sm:px-8 py-12 md:py-16"
      >
        {/* Clean Editorial Hero */}
        <div className="mb-10 md:mb-12">
          <p className="font-sans text-xs font-medium text-[#595854] mb-3">
            Now · {nowConfig.location} · Updated {nowConfig.updatedAt}
          </p>
          <h1 className="font-serif text-4xl md:text-6xl tracking-[-0.025em] text-[#111110] leading-[1.05]">
            What I&apos;m up to now.
          </h1>
        </div>

        {/* Asymmetric Editorial Bento Grid */}
        <div className="grid grid-cols-12 gap-4 md:gap-5">
          {/* Card 1: Working On (col-span-12 md:col-span-7) */}
          <section className="col-span-12 md:col-span-7 rounded-2xl border border-black/[0.08] bg-white p-6 md:p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-sans text-xs font-semibold text-[#595854]">
                  Working On
                </h2>
                <span className="font-mono text-xs text-[#595854] tabular-nums">
                  01—0{nowConfig.workingOn.length}
                </span>
              </div>

              <div className="divide-y divide-black/[0.06]">
                {nowConfig.workingOn.map((item, idx) => (
                  <div
                    key={item.label}
                    className="py-4 first:pt-0 last:pb-0 group flex items-start justify-between gap-4 transition-transform duration-200 hover:translate-x-0.5"
                  >
                    <div className="flex items-start gap-3.5">
                      <span className="font-mono text-xs text-[#595854] pt-0.5 tabular-nums">
                        0{idx + 1}
                      </span>
                      <div>
                        <p className="font-sans text-[15px] font-medium text-[#111110]">
                          {item.label}
                        </p>
                        {item.detail && (
                          <p className="font-sans text-sm text-[#595854] mt-0.5 leading-relaxed">
                            {item.detail}
                          </p>
                        )}
                      </div>
                    </div>
                    {item.tag && (
                      <span className="shrink-0 rounded-full border border-black/[0.08] bg-[#F8F8F6] px-2.5 py-0.5 font-sans text-xs text-[#595854]">
                        {item.tag}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Card 2: Listening (col-span-12 md:col-span-5) */}
          <section className="col-span-12 md:col-span-5 rounded-2xl border border-black/[0.08] bg-white p-6 md:p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-sans text-xs font-semibold text-[#595854]">
                  Listening
                </h2>
                <span className="font-mono text-xs text-[#595854]">On Rotation</span>
              </div>

              <div className="divide-y divide-black/[0.06]">
                {nowConfig.rotationTracks.map((track) => (
                  <div
                    key={`${track.artist}-${track.title}`}
                    className="py-3 first:pt-0 last:pb-0 flex items-baseline justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-sans text-[14px] font-medium text-[#111110] break-words">
                        {track.title}
                      </p>
                      <p className="font-sans text-xs text-[#595854] mt-0.5">
                        {track.artist}
                      </p>
                    </div>
                    <span className="shrink-0 font-sans text-xs text-[#595854]">
                      {track.mood}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Card 3: Watching (col-span-12 md:col-span-6) */}
          <section className="col-span-12 md:col-span-6 rounded-2xl border border-black/[0.08] bg-white p-6 md:p-7">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-sans text-xs font-semibold text-[#595854]">
                Watching
              </h2>
              <span className="font-mono text-xs text-[#595854]">
                Letterboxd
              </span>
            </div>

            <div className="divide-y divide-black/[0.06]">
              {watchingItems.map((item) => (
                <div key={item.label} className="py-3.5 first:pt-0 last:pb-0">
                  {item.href ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-sans text-[15px] font-medium text-[#111110] hover:text-[#9E4F00] transition-colors leading-snug break-words group"
                    >
                      <span>{item.label}</span>
                      <ArrowUpRight
                        className="inline-block w-3.5 h-3.5 ml-1 align-middle opacity-70 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                        aria-hidden="true"
                      />
                    </a>
                  ) : (
                    <p className="font-sans text-[15px] font-medium text-[#111110] leading-snug break-words">
                      {item.label}
                    </p>
                  )}
                  {(item.detail || item.rating) && (
                    <div className="flex items-center justify-between gap-3 mt-1">
                      <p className="font-sans text-xs text-[#595854]">
                        {item.detail ?? ""}
                      </p>
                      {item.rating && (
                        <span className="shrink-0 font-mono text-xs text-[#9E4F00] tracking-tighter">
                          {item.rating}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Card 4: Following & Orbit (col-span-12 md:col-span-6) */}
          <section className="col-span-12 md:col-span-6 rounded-2xl border border-black/[0.08] bg-white p-6 md:p-7 flex flex-col justify-between">
            <div>
              <h2 className="font-sans text-xs font-semibold text-[#595854] mb-5">
                Following &amp; Orbit
              </h2>
              <div className="space-y-4">
                {nowConfig.following.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-black/[0.06] bg-[#F8F8F6]/60 p-4 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="font-sans text-[15px] font-medium text-[#111110]">
                        {item.label}
                      </p>
                      {item.detail && (
                        <p className="font-sans text-sm text-[#595854] mt-0.5 leading-relaxed">
                          {item.detail}
                        </p>
                      )}
                    </div>
                    {item.tag && (
                      <span className="shrink-0 rounded-full border border-black/[0.08] bg-white px-2.5 py-0.5 font-sans text-xs text-[#595854]">
                        {item.tag}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Bottom Interactive Wave Strip */}
        <div className="mt-10 pt-6 border-t border-black/[0.08] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="font-sans text-xs text-[#595854]">
            This is a{" "}
            <a
              href="https://nownownow.com/about"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-[#111110] transition-colors"
            >
              /now page
            </a>{" "}
            inspired by Derek Sivers.
          </p>

          <button
            type="button"
            onClick={handleWave}
            className="group inline-flex items-center gap-2 self-start sm:self-auto rounded-full border border-black/[0.12] bg-white hover:bg-[#111110] hover:text-[#F8F8F6] px-3.5 py-2 font-sans text-xs font-medium text-[#111110] transition-all duration-200 active:scale-[0.95] cursor-pointer"
          >
            <span aria-hidden="true">👋</span>
            <span>Say hi</span>
            {waves > 0 && (
              <span className="font-mono text-xs tabular-nums text-[#595854] group-hover:text-[#F8F8F6]">
                {waves}
              </span>
            )}
            {justWaved && (
              <span className="font-mono text-xs text-[#9E4F00] group-hover:text-[#E59838] font-semibold">
                +1
              </span>
            )}
          </button>
        </div>
      </main>

      <SiteFooter activeSection="now" />
      <AtelierDrawer
        activeSection="now"
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
    </div>
  );
}
