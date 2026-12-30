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

let instagramScriptPromise: Promise<void> | null = null;

function loadInstagramEmbedScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }
  const win = window as unknown as InstagramWindow;
  if (win.instgrm) {
    return Promise.resolve();
  }
  if (instagramScriptPromise) {
    return instagramScriptPromise;
  }

  instagramScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(
      "instagram-embed-script"
    ) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          instagramScriptPromise = null;
          reject(new Error("Instagram embed script failed to load"));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.id = "instagram-embed-script";
    script.src = "https://www.instagram.com/embed.js";
    script.async = true;
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => {
        instagramScriptPromise = null;
        reject(new Error("Instagram embed script failed to load"));
      },
      { once: true }
    );
    document.body.appendChild(script);
  });

  return instagramScriptPromise;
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
  const iframeTitle = `${badgeLabel} — ${resolvedSubtitle} (Instagram)`;

  useEffect(() => {
    if (isOffscreenClone) return;
    let cancelled = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const hostEl = containerRef.current;

    const annotateIframes = (): boolean => {
      if (!hostEl) return false;
      const iframes = hostEl.querySelectorAll("iframe");
      iframes.forEach((iframe) => {
        if (!iframe.getAttribute("title")) {
          iframe.setAttribute("title", iframeTitle);
        }
      });
      return iframes.length > 0;
    };

    const clearFallback = () => {
      if (fallbackTimer !== null) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };

    const observer =
      typeof MutationObserver !== "undefined" && hostEl
        ? new MutationObserver(() => {
            if (annotateIframes()) {
              clearFallback();
            }
          })
        : null;

    if (observer && hostEl) {
      observer.observe(hostEl, { childList: true, subtree: true });
    }

    const processEmbed = () => {
      if (cancelled || typeof window === "undefined") return;
      if (!hostEl || !hostEl.querySelector("blockquote.instagram-media")) {
        return;
      }
      const win = window as unknown as InstagramWindow;
      if (win.instgrm) {
        win.instgrm.Embeds.process();
        if (annotateIframes()) {
          clearFallback();
        }
        return;
      }
      loadInstagramEmbedScript()
        .then(() => {
          if (cancelled) return;
          const loadedWin = window as unknown as InstagramWindow;
          loadedWin.instgrm?.Embeds?.process();
          if (annotateIframes()) {
            clearFallback();
          }
        })
        .catch(() => {
          if (!cancelled) {
            setEmbedFailed(true);
          }
        });
    };

    processEmbed();
    retryTimer = setTimeout(processEmbed, 400);
    fallbackTimer = setTimeout(() => {
      if (!cancelled && !annotateIframes()) {
        setEmbedFailed(true);
      }
    }, 5000);

    return () => {
      cancelled = true;
      if (retryTimer !== null) clearTimeout(retryTimer);
      clearFallback();
      observer?.disconnect();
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
  }, [isOffscreenClone, postUrl, iframeTitle]);

  if (isOffscreenClone) {
    return (
      <div className="w-full select-none" aria-hidden="true">
        <div
          className={`relative w-full max-w-[540px] mx-auto bg-[#FFFFFF] rounded-none border border-black/[0.09] overflow-hidden flex flex-col ${
            isWalk
              ? "p-2.5 sm:p-3 max-h-[clamp(230px,46dvh,400px)]"
              : "p-3 sm:p-4 md:p-5 pb-4 md:pb-5"
          }`}
        >
          <div
            className={`w-full rounded-none bg-[#F8F8F6] border border-black/[0.09] flex flex-col items-center justify-center p-5 text-center gap-1.5 ${
              isWalk ? "h-[clamp(140px,30dvh,280px)]" : "aspect-[4/5]"
            }`}
          >
            <span className="font-mono text-xs text-[#595854]">
              {badgeLabel}
            </span>
            <span className="font-sans text-xs sm:text-sm font-medium text-[#111110] line-clamp-2">
              {resolvedSubtitle}
            </span>
            <span className="font-mono text-xs text-[#9E4F00]">@beamingmotion</span>
          </div>
          <div className="mt-2.5 px-0.5 flex items-center justify-between gap-2 font-mono text-xs text-[#595854] border-t border-black/[0.09] pt-2 shrink-0">
            <span className="font-semibold text-[#111110] text-xs truncate">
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
        className={`relative w-full max-w-[540px] mx-auto bg-[#FFFFFF] rounded-none border border-black/[0.09] group overflow-hidden flex flex-col ${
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
            className={`flex flex-col items-center justify-center text-center gap-2.5 w-full rounded-none bg-[#F8F8F6] border border-black/[0.09] px-5 hover:bg-[#EFEFE9] transition-colors cursor-pointer ${
              isWalk
                ? "max-h-[clamp(140px,32dvh,300px)] py-6 min-h-[140px]"
                : "aspect-[4/4.2] py-8"
            }`}
          >
            <span className="font-mono text-xs text-[#595854]">
              {badgeLabel}
            </span>
            <span className="font-sans font-semibold text-sm sm:text-base text-[#111110] max-w-[28ch] text-balance">
              {resolvedSubtitle}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none bg-[#111110] text-[#F8F8F6] font-mono text-xs font-medium mt-0.5">
              <span>@beamingmotion</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </a>
        ) : (
          <div
            className={`relative w-full rounded-none bg-[#FFFFFF] ${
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
                background: "#FFFFFF",
                border: 0,
                borderRadius: "0px",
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
                        backgroundColor: "#F8F8F6",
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
                          backgroundColor: "#F8F8F6",
                          borderRadius: "0px",
                          flexGrow: 0,
                          height: "14px",
                          marginBottom: "6px",
                          width: "100px",
                        }}
                      />
                      <div
                        style={{
                          backgroundColor: "#F8F8F6",
                          borderRadius: "0px",
                          flexGrow: 0,
                          height: "14px",
                          width: "60px",
                        }}
                      />
                    </div>
                  </div>
                  <div style={{ padding: isWalk ? "10% 0" : "19% 0" }} />
                  <div style={{ paddingTop: "8px", color: "#9E4F00", fontSize: "14px", fontWeight: 550 }}>
                    {lang === "th" ? "ดูโพสต์นี้บน Instagram" : "View this publication on Instagram"}
                  </div>
                </a>
              </div>
            </blockquote>
          </div>
        )}

        {/* Documentary Footer Bar */}
        <div
          className={`px-0.5 flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 font-mono text-xs text-[#595854] border-t border-black/[0.09] shrink-0 ${
            isWalk ? "mt-2 pt-2" : "mt-3 pt-2.5"
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <span className="font-semibold text-[#111110] text-xs shrink-0 group-hover:text-[#9E4F00] transition-colors">
              {badgeLabel}
            </span>
            <span className="text-[#595854] shrink-0" aria-hidden="true">·</span>
            <span className="text-[#595854] truncate min-w-0 text-xs">
              {resolvedSubtitle}
            </span>
          </div>
          <a
            href={postUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-[#9E4F00] hover:underline underline-offset-4 font-semibold shrink-0 cursor-pointer"
          >
            <span>@beamingmotion</span>
            <span className="sr-only"> — {resolvedSubtitle}</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
