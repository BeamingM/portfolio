"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import BrandMark from "@/components/BrandMark";
import SiteFooter from "@/components/SiteFooter";
import AtelierDrawer from "@/components/AtelierDrawer";
import { getContactEmail } from "@/config/gallery";
import { useLanguage } from "@/context/LanguageContext";
import { triggerHaptic } from "@/utils/haptics";
import {
  ArrowLeft,
  ArrowUpRight,
  FileText,
  Globe,
  Mail,
  Menu,
} from "lucide-react";
import { TwitterXIcon, InstagramIcon } from "@/components/SocialIcons";
import { trackContactReveal } from "@/utils/analytics";

export default function AboutClient() {
  const { lang } = useLanguage();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isEmailRevealed, setIsEmailRevealed] = useState(false);
  const [revealedEmail, setRevealedEmail] = useState("");
  const [copied, setCopied] = useState(false);

  // Direct inquiries channel: hello@chakarin.pics (runtime obfuscated to prevent bot harvesting)
  const handleRevealAndCopyEmail = () => {
    const email = getContactEmail();
    setRevealedEmail(email);
    setIsEmailRevealed(true);
    navigator.clipboard?.writeText?.(email)?.catch(() => {});
    triggerHaptic("success");
    setCopied(true);
    trackContactReveal("about_page", "email");
    setTimeout(() => setCopied(false), 2400);
  };

  return (
    <div className="relative min-h-screen bg-[#F8F8F6] text-[#111110] selection:bg-[#111110] selection:text-[#F8F8F6]">
      {/* Whisper-Thin Monochrome Sticky Header (48px mobile / 52px desktop) */}
      <header className="sticky top-0 z-40 w-full h-12 md:h-[52px] bg-[#F8F8F6]/94 border-b border-black/[0.08]">
        <div className="max-w-[1440px] mx-auto h-full px-3.5 sm:px-6 lg:px-10 flex items-center justify-between gap-2">
          {/* Back Link to Gallery */}
          <Link
            href="/"
            onClick={() => triggerHaptic("light")}
            className="inline-flex items-center gap-1.5 font-sans text-xs font-medium text-[#595854] hover:text-[#111110] transition-colors duration-[150ms] group cursor-pointer min-h-[40px] py-2 pr-1 shrink-0"
          >
            <ArrowLeft
              className="w-3.5 h-3.5 transition-transform duration-[150ms] group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">
              {lang === "th" ? "กลับสู่แกลเลอรี" : "Back to Gallery"}
            </span>
            <span className="sm:hidden">
              {lang === "th" ? "แกลเลอรี" : "Gallery"}
            </span>
          </Link>

          {/* Center Brand */}
          <Link
            href="/"
            onClick={() => triggerHaptic("light")}
            className="cursor-pointer min-w-0"
          >
            <BrandMark showSubtitle={false} collapseSecondary={true} />
          </Link>

          {/* Right Controls: Unified Icon-Only Menu Trigger */}
          <div className="flex items-center shrink-0">
            <button
              onClick={() => {
                triggerHaptic("light");
                setIsDrawerOpen(true);
              }}
              type="button"
              aria-expanded={isDrawerOpen}
              aria-controls="atelier-drawer"
              aria-label="Open menu"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full text-[#595854] hover:text-[#111110] hover:bg-black/[0.05] active:scale-[0.96] transition-[background-color,color,transform] duration-[150ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Monograph Profile */}
      <main
        id="main-content"
        tabIndex={-1}
        className="max-w-4xl mx-auto px-4 sm:px-6 md:px-10 pt-10 sm:pt-16 pb-16"
      >
        {/* Artist Identity & Unframed 0px Portrait Plate */}
        <div className="border-b border-black/[0.09] pb-10 mb-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            {/* Sharp 0px Archival Portrait with .plate-edge */}
            <div className="md:col-span-4 relative">
              <div className="relative aspect-[4/3] rounded-none overflow-hidden bg-[#EFEFE9] plate-edge">
                <Image
                  src="/profile.jpg"
                  alt="จักริน ลิ้มป์อุดม (Chakarin Limudom)"
                  fill
                  sizes="(max-width: 768px) 100vw, 320px"
                  className="object-cover object-center rounded-none"
                  draggable={false}
                  data-protected="true"
                  priority
                  unoptimized
                />
                <div
                  className="photo-shield"
                  onContextMenu={(e) => e.preventDefault()}
                  onDragStart={(e) => e.preventDefault()}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between font-mono text-xs tabular-nums text-[#595854]">
                <span>Portrait</span>
                <span>Bangkok · 2026</span>
              </div>
            </div>

            {/* Artist Name & Lead */}
            <div className="md:col-span-8 space-y-2.5 min-w-0">
              <div className="flex flex-col xl:flex-row xl:flex-wrap xl:items-baseline gap-1 xl:gap-3.5 min-w-0">
                <h1 className="font-sans font-bold text-3xl sm:text-4xl md:text-[42px] text-[#111110] tracking-[-0.025em] leading-[1.15] sm:whitespace-nowrap">
                  จักริน ลิ้มป์อุดม
                </h1>
                <span className="font-sans text-sm text-[#595854]">
                  Chakarin Limudom ·{" "}
                  <span className="font-serif italic text-[17px]">
                    BeamingMotion
                  </span>
                </span>
              </div>
              <p className="font-sans text-xs sm:text-[13px] font-medium text-[#9E4F00]">
                Photographer based in Bangkok
              </p>
              <p className="font-sans text-sm sm:text-[15px] text-[#595854] leading-[1.6] pt-1 max-w-[62ch] text-pretty">
                {lang === "th"
                  ? "บันทึกภาพชีวิตประจำวันและผู้คนรอบตัว"
                  : "Everyday light, transit, and candid scenes around Bangkok."}
              </p>
            </div>
          </div>
        </div>

        {/* Bilingual Bio (Authentic Human Voice) */}
        <div className="text-[#111110]/90 leading-[1.65] text-base mb-14">
          <div className="space-y-4 max-w-[62ch]">
            <p className="font-sans leading-[1.65] text-pretty">
              I started taking photos because I like catching people as they
              actually live, not counting to three while they pose for the lens.
              Pressing the shutter is just how I hold on to ordinary instants
              before they pass. Most of the time I am wandering around,
              watching, and trying to blend in while{" "}
              <span className="whitespace-nowrap">holding a camera :)</span>
            </p>
            <p className="font-sans text-[15px] text-[#595854] leading-[1.6] text-pretty">
              Most frames focus on available light, unscripted street scenes,
              and people going about their day.
            </p>
          </div>
        </div>

        {/* Archive Series Overview */}
        <section className="border-t border-black/[0.09] pt-10 pb-12">
          <h2 className="font-sans text-base font-semibold text-[#111110] mb-5">
            {lang === "th" ? "ซีรีส์ภาพถ่าย" : "Archive Chapters"}
          </h2>

          <p className="font-sans text-[15px] sm:text-base leading-[1.65] text-[#111110]/85 mb-7 max-w-[65ch] text-pretty">
            {lang === "th"
              ? "ภาพในชุดนี้แบ่งเป็น 3 หมวดตามช่วงเวลาและสถานที่ที่ได้ไปถ่าย เริ่มจากงานส่วนตัวตามเส้นทางรถไฟสายใต้ เพชรบุรี และอ่างเก็บน้ำเขาเต่า ถัดมาคืองานบันทึกภาพกิจกรรมกับเพื่อนร่วมรุ่นที่สวนผึ้งและงานครบรอบ 50 ปี 6 ตุลา ที่ธรรมศาสตร์ ท่าพระจันทร์ และภาพกิจกรรมชมรมกับเวทีดนตรีที่ธรรมศาสตร์ รังสิต"
              : "The archive groups into three chapters by place: personal photographs along the Southern Railway line, Phetchaburi, and Khao Tao Reservoir; documentary work from Suan Phueng and the 50th Anniversary of October 6 at Thammasat Tha Prachan; and student club and live stage coverage at Thammasat Rangsit."}
          </p>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-sans text-sm font-medium">
            <Link
              href="/?section=personal"
              onClick={() => triggerHaptic("light")}
              className="text-[#111110] hover:text-[#9E4F00] transition-colors duration-[150ms] inline-flex items-center gap-1.5 group cursor-pointer"
            >
              <span>{lang === "th" ? "ภาพส่วนตัว" : "Personal"}</span>
              <span
                className="transition-transform duration-[150ms] group-hover:translate-x-0.5"
                aria-hidden="true"
              >
                →
              </span>
            </Link>
            <span className="text-black/20" aria-hidden="true">
              ·
            </span>
            <Link
              href="/?section=tu-photo"
              onClick={() => triggerHaptic("light")}
              className="text-[#111110] hover:text-[#9E4F00] transition-colors duration-[150ms] inline-flex items-center gap-1.5 group cursor-pointer"
            >
              <span>{lang === "th" ? "กิจกรรม มธ." : "TU Photo"}</span>
              <span
                className="transition-transform duration-[150ms] group-hover:translate-x-0.5"
                aria-hidden="true"
              >
                →
              </span>
            </Link>
            <span className="text-black/20" aria-hidden="true">
              ·
            </span>
            <Link
              href="/?section=psctu"
              onClick={() => triggerHaptic("light")}
              className="text-[#111110] hover:text-[#9E4F00] transition-colors duration-[150ms] inline-flex items-center gap-1.5 group cursor-pointer"
            >
              <span>PSC.TU</span>
              <span
                className="transition-transform duration-[150ms] group-hover:translate-x-0.5"
                aria-hidden="true"
              >
                →
              </span>
            </Link>
          </div>
        </section>

        {/* Direct Inquiries, Social & Resume */}
        <section className="border-t border-black/[0.09] pt-10 pb-6">
          <h2 className="font-sans text-base font-semibold text-[#111110] mb-8">
            {lang === "th" ? "ติดต่อและข้อมูลเพิ่มเติม" : "Contact & Links"}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-12">
            {/* Column 1: Direct Email */}
            <div className="space-y-3">
              <div className="font-sans text-xs font-semibold text-[#595854] flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#111110]" aria-hidden="true" />
                <span>{lang === "th" ? "อีเมลติดต่อ" : "Direct Email"}</span>
              </div>
              <div className="space-y-2">
                {!isEmailRevealed ? (
                  <button
                    onClick={handleRevealAndCopyEmail}
                    type="button"
                    className="inline-flex items-center gap-2 py-2 px-3.5 rounded-full border border-black/[0.09] bg-white hover:border-[#111110] active:scale-[0.96] transition-[border-color,transform] duration-[150ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer text-xs font-sans font-medium text-[#111110]"
                  >
                    <span>
                      {lang === "th"
                        ? "คลิกเพื่อดูและคัดลอกอีเมล"
                        : "Click to reveal & copy email"}
                    </span>
                  </button>
                ) : (
                  <a
                    href={`mailto:${revealedEmail || getContactEmail()}`}
                    onClick={() => {
                      triggerHaptic("light");
                      trackContactReveal("about_page_mailto", "email");
                    }}
                    className="font-sans font-semibold text-sm text-[#111110] hover:text-[#9E4F00] transition-colors break-all"
                  >
                    {revealedEmail || getContactEmail()}
                  </a>
                )}
                <span className="sr-only" aria-live="polite">
                  {copied
                    ? lang === "th"
                      ? "คัดลอกอีเมลไปยังคลิปบอร์ดแล้ว"
                      : "Email copied to clipboard"
                    : ""}
                </span>
              </div>
              <p className="font-sans text-[13px] text-[#595854] leading-[1.6] text-pretty">
                {lang === "th"
                  ? "สำหรับงานถ่ายภาพ โปรเจกต์ หรือติดต่อสอบถาม"
                  : "For assignments, collaborations, and photography inquiries."}
              </p>
            </div>

            {/* Column 2: Social Channels */}
            <div className="space-y-3">
              <div className="font-sans text-xs font-semibold text-[#595854] flex items-center gap-2">
                <Globe
                  className="w-3.5 h-3.5 text-[#595854]"
                  aria-hidden="true"
                />
                <span>{lang === "th" ? "โซเชียลมีเดีย" : "Social"}</span>
              </div>
              <div className="space-y-2.5 font-sans text-sm">
                <a
                  href="https://www.instagram.com/beamingmotion"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic("light")}
                  className="flex items-center justify-between text-[#111110] hover:text-[#9E4F00] transition-colors py-0.5 group"
                >
                  <span className="flex items-center gap-1.5 text-[#595854]">
                    <InstagramIcon
                      className="w-3.5 h-3.5 text-[#595854] group-hover:text-[#9E4F00] transition-colors"
                      aria-hidden="true"
                    />
                    <span>Instagram</span>
                  </span>
                  <span className="font-medium text-[#111110] group-hover:text-inherit">
                    @beamingmotion
                  </span>
                </a>
                <a
                  href="https://x.com/beamingmotion"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic("light")}
                  className="flex items-center justify-between text-[#111110] hover:text-[#9E4F00] transition-colors py-0.5 group"
                >
                  <span className="flex items-center gap-1.5 text-[#595854]">
                    <TwitterXIcon
                      className="w-3.5 h-3.5 text-[#595854] group-hover:text-[#9E4F00] transition-colors"
                      aria-hidden="true"
                    />
                    <span>X</span>
                  </span>
                  <span className="font-medium text-[#111110] group-hover:text-inherit">
                    @beamingmotion
                  </span>
                </a>
              </div>
              <p className="font-sans text-[13px] text-[#595854] leading-[1.6] text-pretty">
                {lang === "th"
                  ? "อัปเดตภาพถ่ายและบันทึกประจำวัน"
                  : "Recent photographs and daily updates."}
              </p>
            </div>

            {/* Column 3: Resume */}
            <div className="space-y-3">
              <div className="font-sans text-xs font-semibold text-[#595854] flex items-center gap-2">
                <FileText
                  className="w-3.5 h-3.5 text-[#111110]"
                  aria-hidden="true"
                />
                <span>{lang === "th" ? "ประวัติการทำงาน" : "Resume"}</span>
              </div>
              <div>
                <a
                  href="/resume.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic("light")}
                  className="inline-flex items-center gap-1.5 font-sans text-sm font-semibold text-[#111110] hover:text-[#9E4F00] transition-colors group"
                >
                  <span>{lang === "th" ? "เปิดไฟล์เรซูเม่ (PDF)" : "View Resume (PDF)"}</span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-[#595854] group-hover:text-[#9E4F00] transition-transform duration-[150ms] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </a>
              </div>
              <p className="font-sans text-[13px] text-[#595854] leading-[1.6] text-pretty">
                {lang === "th"
                  ? "ประวัติและประสบการณ์ฉบับเต็ม"
                  : "Full background and experience."}
              </p>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter activeSection="about" />

      <AtelierDrawer
        activeSection="about"
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
    </div>
  );
}
