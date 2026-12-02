"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BrandMark from "@/components/BrandMark";
import { useLanguage } from "@/context/LanguageContext";
import { triggerHaptic } from "@/utils/haptics";

export default function NotFoundClient() {
  const { lang } = useLanguage();

  useEffect(() => {
    document.title =
      lang === "th"
        ? "404 · ไม่พบหน้าที่ต้องการ — CHAKARIN L."
        : "404 · Frame Not Found — CHAKARIN L.";
  }, [lang]);

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#111110] flex flex-col justify-between p-4 sm:p-10 md:p-14">
      {/* Top Header */}
      <header className="w-full flex items-center justify-between gap-2 sm:gap-3 min-w-0">
        <Link href="/" className="inline-block cursor-pointer shrink-0">
          <BrandMark
            centerFactor={0}
            showSubtitle={false}
            alwaysCollapseSecondary={true}
          />
        </Link>
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="font-mono text-xs tabular-nums text-[#595854] shrink-0">
            <span className="hidden sm:inline">
              {lang === "th" ? "404 · ไม่พบหน้านี้" : "404 · Frame Not Found"}
            </span>
            <span className="sm:hidden">404</span>
          </div>
        </div>
      </header>

      {/* Main Message */}
      <main
        id="main-content"
        tabIndex={-1}
        className="my-auto max-w-lg mx-auto text-center space-y-5 py-12"
      >
        <h1
          className={`font-sans font-bold text-3xl sm:text-5xl text-[#111110] ${
            lang === "th" ? "tracking-normal" : "tracking-[-0.025em]"
          } leading-[1.15] text-balance`}
        >
          {lang === "th" ? "ไม่พบหน้าที่ต้องการ" : "Frame Not Found"}
        </h1>
        <p className="font-sans text-[15px] sm:text-base text-[#595854] leading-[1.6] max-w-md mx-auto text-pretty">
          {lang === "th"
            ? "ไม่มีภาพถ่ายหรือหน้าที่ต้องการตาม URL นี้ กลับไปยังหน้าหลักเพื่อชมภาพถ่ายทั้งหมด"
            : "That photograph or page is not in this archive. Return to the main gallery."}
        </p>
        <div className="pt-2">
          <Link
            href="/"
            onClick={() => triggerHaptic("light")}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111110] text-[#F8F8F6] hover:bg-[#2A2A28] active:scale-[0.96] transition-[background-color,transform] duration-[150ms] ease-[cubic-bezier(0.22,1,0.36,1)] font-sans text-sm font-medium cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === "th" ? "กลับสู่แกลเลอรี" : "Back to Gallery"}</span>
          </Link>
        </div>
      </main>

      {/* Colophon */}
      <footer className="w-full flex flex-col sm:flex-row items-center justify-between gap-2 pt-5 border-t border-black/[0.09] font-mono text-xs text-[#595854]">
        <div>จักริน ลิ้มป์อุดม · CHAKARIN L.</div>
        <div>chakarin.pics</div>
      </footer>
    </div>
  );
}
