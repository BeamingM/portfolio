"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

interface InstagramEmbedProps {
  postUrl?: string;
  isOffscreenClone?: boolean;
  badgeLabel?: string;
  subtitle?: string;
  subtitleTh?: string;
  variant?: "walk" | "grid";
}

interface InstagramWindow extends Window {
  instgrm?: {
    Embeds: {
      process: () => void;
    };
  };
}

export default function InstagramEmbed({
  postUrl = "https://www.instagram.com/p/DcbOhDcmWNE/",
  isOffscreenClone = false,
  badgeLabel = "TU PHOTO",
  subtitle = "Official Instagram Feature",
  subtitleTh = "โพสต์แนะนำบน Instagram",
  variant = "grid",
}: InstagramEmbedProps) {
  const { lang } = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);
  const [embedFailed, setEmbedFailed] = useState(false);

  const isWalk = variant === "walk";
  const resolvedSubtitle = lang === "th" ? subtitleTh : subtitle;

  useEffect(() => {
    if (isOffscreenClone) return;
    let cancelled = false;
    let boundScript: HTMLScriptElement | null = null;

    const handleScriptLoad = () => {
      if (cancelled) return;
      const loadedWin = window as unknown as InstagramWindow;
      loadedWin.instgrm?.Embeds?.process();
    };

    const handleScriptError = () => {
      if (!cancelled) {
        setEmbedFailed(true);
      }
    };

    const processEmbed = () => {
      if (cancelled || typeof window === "undefined") return;
      const host = containerRef.current;
      if (host && !host.querySelector("blockquote.instagram-media")) {
        return;
      }
      const win = window as unknown as InstagramWindow;
      if (win.instgrm) {
        win.instgrm.Embeds.process();
      } else {
        const existingScript = document.getElementById("instagram-embed-script") as HTMLScriptElement | null;
        if (!existingScript) {
          const script = document.createElement("script");
          script.id = "instagram-embed-script";
          script.src = "https://www.instagram.com/embed.js";
          script.async = true;
          script.addEventListener("load", handleScriptLoad, { once: true });
          script.addEventListener("error", handleScriptError, { once: true });
          boundScript = script;
          document.body.appendChild(script);
        } else {
          boundScript = existingScript;
          existingScript.addEventListener("load", handleScriptLoad, { once: true });
          existingScript.addEventListener("error", handleScriptError, { once: true });
        }
      }
    };

    processEmbed();
    const timer = setTimeout(processEmbed, 400);
    const fallbackTimer = setTimeout(() => {
      if (!cancelled && containerRef.current && !containerRef.current.querySelector("iframe")) {
        setEmbedFailed(true);
      }
    }, 5000);
    const hostEl = containerRef.current;
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(fallbackTimer);
      if (boundScript) {
        boundScript.removeEventListener("load", handleScriptLoad);
        boundScript.removeEventListener("error", handleScriptError);
      }
      if (hostEl) {
        hostEl.querySelectorAll("iframe").forEach((iframe) => {
          try {
            iframe.src = "about:blank";
          } catch {
            // Ignore cross-origin cleanup restrictions
          }
        });
      }
    };
  }, [isOffscreenClone, postUrl]);

  if (isOffscreenClone) {
    return (
      <div className="w-full select-none" aria-hidden="true">
        <div
          className={`relative w-full max-w-[540px] mx-auto bg-[#FFFFFF] rounded-sm border border-[#E5E5DF] shadow-sm overflow-hidden flex flex-col ${
            isWalk
              ? "p-2.5 sm:p-3 max-h-[clamp(230px,46dvh,400px)]"
              : "p-3 sm:p-4 md:p-5 pb-4 md:pb-5"
          }`}
        >
          <div
            className={`w-full rounded-xs bg-[#F7F7F5] border border-[#E5E5DF]/70 flex flex-col items-center justify-center p-5 text-center gap-1.5 ${
              isWalk ? "h-[clamp(140px,30dvh,280px)]" : "aspect-[4/5]"
            }`}
          >
            <span className="font-mono text-xs tracking-widest uppercase text-[#4E4D49]">
              {badgeLabel}
            </span>
            <span className="font-sans text-xs sm:text-sm font-medium text-[#161615] line-clamp-2">
              {resolvedSubtitle}
            </span>
            <span className="font-mono text-xs text-[#9E4F00]">@beamingmotion</span>
          </div>
          <div className="mt-2.5 px-0.5 flex items-center justify-between gap-2 font-mono text-xs text-[#4E4D49] border-t border-[#E5E5DF] pt-2 shrink-0">
            <span className="font-bold tracking-wider text-[#161615] uppercase text-xs truncate">
              {badgeLabel}
            </span>
            <span className="text-xs text-[#9E4F00] font-semibold shrink-0">@beamingmotion</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full select-none">
      <div
        ref={containerRef}
        data-figma-photo="true"
        data-photo-series={`${badgeLabel} · ${subtitle}`}
        data-photo-specs="Instagram Embed · @beamingmotion"
        className={`relative w-full max-w-[540px] mx-auto bg-[#FFFFFF] rounded-sm border border-[#E5E5DF] shadow-sm hover:shadow-md transition-shadow duration-200 group overflow-hidden flex flex-col ${
          isWalk
            ? "p-2.5 sm:p-3.5 max-h-[clamp(230px,46dvh,400px)]"
            : "p-3 sm:p-4 md:p-5 pb-4 md:pb-5"
        }`}
      >
        {/* Embedded Instagram Media (with internal Walk height clamp & graceful offline fallback) */}
        {embedFailed ? (
          <a
            href={postUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex flex-col items-center justify-center text-center gap-2.5 w-full rounded-xs bg-[#FAF8F4] border border-[#E5E5DF] px-5 hover:bg-[#F3EFE6] transition-colors cursor-pointer ${
              isWalk
                ? "max-h-[clamp(140px,32dvh,300px)] py-6 min-h-[140px]"
                : "aspect-[4/4.2] py-8"
            }`}
          >
            <span className="font-mono text-xs tracking-[0.14em] uppercase text-[#4E4D49]">
              {badgeLabel}
            </span>
            <span className="font-sans font-semibold text-sm sm:text-base text-[#161615] max-w-[28ch] text-balance">
              {resolvedSubtitle}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#161615] text-[#FAF8F5] font-mono text-xs font-medium mt-0.5">
              <span>@beamingmotion</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </span>
          </a>
        ) : (
          <div
            className={`relative w-full rounded-xs bg-white ${
              isWalk
                ? "max-h-[clamp(140px,32dvh,300px)] overflow-y-auto overflow-x-hidden no-scrollbar"
                : "overflow-hidden"
            }`}
          >
            <blockquote
              className="instagram-media"
              data-instgrm-captioned=""
              data-instgrm-permalink={postUrl}
              data-instgrm-version="14"
              style={{
                background: "#FFF",
                border: 0,
                borderRadius: "3px",
                boxShadow: "none",
                margin: "1px",
                maxWidth: "540px",
                minWidth: "0px",
                padding: 0,
                width: "calc(100% - 2px)",
              }}
            >
              <div style={{ padding: isWalk ? "12px" : "16px" }}>
                <a
                  href={postUrl}
                  style={{
                    background: "#FFFFFF",
                    lineHeight: 0,
                    padding: "0 0",
                    textAlign: "center",
                    textDecoration: "none",
                    width: "100%",
                  }}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <div style={{ display: "flex", flexDirection: "row", alignItems: "center" }}>
                    <div
                      style={{
                        backgroundColor: "#F4F4F4",
                        borderRadius: "50%",
                        flexGrow: 0,
                        height: "40px",
                        marginRight: "14px",
                        width: "40px",
                      }}
                    />
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        flexGrow: 1,
                        justifyContent: "center",
                      }}
                    >
                      <div
                        style={{
                          backgroundColor: "#F4F4F4",
                          borderRadius: "4px",
                          flexGrow: 0,
                          height: "14px",
                          marginBottom: "6px",
                          width: "100px",
                        }}
                      />
                      <div
                        style={{
                          backgroundColor: "#F4F4F4",
                          borderRadius: "4px",
                          flexGrow: 0,
                          height: "14px",
                          width: "60px",
                        }}
                      />
                    </div>
                  </div>
                  <div style={{ padding: isWalk ? "10% 0" : "19% 0" }} />
                  <div style={{ paddingTop: "8px", color: "#3897f0", fontSize: "14px", fontWeight: 550 }}>
                    {lang === "th" ? "ดูโพสต์นี้บน Instagram" : "View this publication on Instagram"}
                  </div>
                </a>
              </div>
            </blockquote>
          </div>
        )}

        {/* Documentary Footer Bar */}
        <div
          className={`px-0.5 flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 font-mono text-xs text-[#4E4D49] border-t border-[#E5E5DF] shrink-0 ${
            isWalk ? "mt-2 pt-2" : "mt-3 pt-2.5"
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <span className="font-bold tracking-wider text-[#161615] uppercase text-xs shrink-0 group-hover:text-[var(--accent-editorial,#9E4F00)] transition-colors">
              {badgeLabel}
            </span>
            <span className="text-[#C8C4B8] shrink-0" aria-hidden="true">·</span>
            <span className="text-[#4E4D49] truncate min-w-0 tracking-wide text-xs">
              {resolvedSubtitle}
            </span>
          </div>
          <a
            href={postUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-[var(--accent-editorial,#9E4F00)] hover:underline underline-offset-4 font-semibold shrink-0 cursor-pointer"
          >
            <span>@beamingmotion</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
