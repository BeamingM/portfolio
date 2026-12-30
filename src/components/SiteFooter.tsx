"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getContactEmail } from "@/config/gallery";
import { useLanguage } from "@/context/LanguageContext";
import { triggerHaptic } from "@/utils/haptics";
import { trackContactReveal } from "@/utils/analytics";
import { ArrowUpRight, Camera, FileText, Mail } from "lucide-react";
import { TwitterXIcon, Instagram } from "@/components/SocialIcons";

interface SiteFooterProps {
  activeSection?: string;
  onSelectSection?: (sectionId: string) => void;
}

export default function SiteFooter({
  activeSection = "all",
  onSelectSection,
}: SiteFooterProps) {
  const pathname = usePathname();
  const { lang } = useLanguage();
  const [isEmailRevealed, setIsEmailRevealed] = useState(false);
  const [revealedEmail, setRevealedEmail] = useState("");
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const handleRevealAndCopyEmail = () => {
    const email = getContactEmail();
    setRevealedEmail(email);
    setIsEmailRevealed(true);
    navigator.clipboard?.writeText?.(email)?.catch(() => {});
    triggerHaptic("success");
    setCopied(true);
    trackContactReveal("site_footer", "email");
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = setTimeout(() => setCopied(false), 2400);
  };

  const handleSectionClick = (sectionId: string, e?: React.MouseEvent) => {
    triggerHaptic("light");
    if (onSelectSection) {
      e?.preventDefault();
      onSelectSection(sectionId);
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      const target =
        document.getElementById("photos-archive") ||
        document.getElementById("hero-filter-anchor");
      if (target) {
        target.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
      } else {
        window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
      }
    }
  };

  return (
    <footer className="w-full border-t border-black/[0.09] bg-[#F8F8F6] text-[#111110]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 md:py-16">
        {/* Top Wordmark Colophon */}
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 pb-8 border-b border-black/[0.09]">
          <div className="flex items-baseline gap-2">
            <span
              translate="no"
              className="font-sans text-lg sm:text-xl font-bold tracking-[-0.025em] text-[#111110]"
            >
              CHAKARIN L.
            </span>
            <span className="text-[#111110]/25 text-sm" aria-hidden="true">
              /
            </span>
            <span
              translate="no"
              className="font-serif italic font-normal text-xl sm:text-2xl text-[#595854]"
            >
              BeamingMotion
            </span>
          </div>
          <p className="font-sans text-xs text-[#595854]">
            Photographer based in Bangkok
          </p>
        </div>

        {/* 3-Column Swiss Monograph Directory */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-10 md:gap-8 py-10 border-b border-black/[0.09] text-sm">
          {/* Column 1: Archive Series */}
          <div className="space-y-3">
            <h2 className="font-sans text-xs font-semibold text-[#111110]">
              {lang === "th" ? "หมวดภาพถ่าย" : "Archive"}
            </h2>
            <ul className="space-y-2.5">
              <li>
                <Link
                  href="/#photos-archive"
                  onClick={(e) => handleSectionClick("all", e)}
                  aria-current={pathname === "/" && activeSection === "all" ? "true" : undefined}
                  className={`inline-flex items-center transition-colors duration-[150ms] cursor-pointer ${
                    activeSection === "all"
                      ? "text-[#111110] font-semibold underline underline-offset-4 decoration-1"
                      : "text-[#595854] hover:text-[#111110]"
                  }`}
                >
                  {lang === "th" ? "ทั้งหมด" : "All"}
                </Link>
              </li>
              <li>
                <Link
                  href="/?section=personal"
                  onClick={(e) => handleSectionClick("personal", e)}
                  aria-current={pathname === "/" && activeSection === "personal" ? "true" : undefined}
                  className={`inline-flex items-center transition-colors duration-[150ms] cursor-pointer ${
                    activeSection === "personal"
                      ? "text-[#111110] font-semibold underline underline-offset-4 decoration-1"
                      : "text-[#595854] hover:text-[#111110]"
                  }`}
                >
                  {lang === "th" ? "ภาพส่วนตัว" : "Personal"}
                </Link>
              </li>
              <li>
                <Link
                  href="/?section=tu-photo"
                  onClick={(e) => handleSectionClick("tu-photo", e)}
                  aria-current={pathname === "/" && activeSection === "tu-photo" ? "true" : undefined}
                  className={`inline-flex items-center transition-colors duration-[150ms] cursor-pointer ${
                    activeSection === "tu-photo"
                      ? "text-[#111110] font-semibold underline underline-offset-4 decoration-1"
                      : "text-[#595854] hover:text-[#111110]"
                  }`}
                >
                  {lang === "th" ? "กิจกรรม มธ." : "TU Photo"}
                </Link>
              </li>
              <li>
                <Link
                  href="/?section=psctu"
                  onClick={(e) => handleSectionClick("psctu", e)}
                  aria-current={pathname === "/" && activeSection === "psctu" ? "true" : undefined}
                  className={`inline-flex items-center transition-colors duration-[150ms] cursor-pointer ${
                    activeSection === "psctu"
                      ? "text-[#111110] font-semibold underline underline-offset-4 decoration-1"
                      : "text-[#595854] hover:text-[#111110]"
                  }`}
                >
                  PSC.TU
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Pages & Tools */}
          <div className="space-y-3">
            <h2 className="font-sans text-xs font-semibold text-[#111110]">
              {lang === "th" ? "หน้าหลักและข้อมูล" : "Pages"}
            </h2>
            <ul className="space-y-2.5">
              <li>
                <Link
                  href="/"
                  onClick={() => triggerHaptic("light")}
                  aria-current={pathname === "/" ? "page" : undefined}
                  className={`transition-colors duration-[150ms] ${
                    pathname === "/"
                      ? "text-[#111110] font-semibold underline underline-offset-4 decoration-1"
                      : "text-[#595854] hover:text-[#111110]"
                  }`}
                >
                  {pathname === "/about" || pathname === "/now" ? (
                    <>
                      <span className="hidden sm:inline">
                        {lang === "th" ? "กลับสู่แกลเลอรี" : "Back to Gallery"}
                      </span>
                      <span className="sm:hidden">
                        {lang === "th" ? "แกลเลอรี" : "Gallery"}
                      </span>
                    </>
                  ) : lang === "th" ? (
                    "แกลเลอรี"
                  ) : (
                    "Gallery"
                  )}
                </Link>
              </li>
              <li>
                <Link
                  href="/about"
                  onClick={() => triggerHaptic("light")}
                  aria-current={pathname === "/about" ? "page" : undefined}
                  className={`transition-colors duration-[150ms] ${
                    pathname === "/about" || activeSection === "about"
                      ? "text-[#111110] font-semibold underline underline-offset-4 decoration-1"
                      : "text-[#595854] hover:text-[#111110]"
                  }`}
                >
                  {lang === "th" ? "เกี่ยวกับ" : "About"}
                </Link>
              </li>
              <li>
                <Link
                  href="/now"
                  onClick={() => triggerHaptic("light")}
                  aria-current={pathname === "/now" ? "page" : undefined}
                  className={`transition-colors duration-[150ms] ${
                    pathname === "/now" || activeSection === "now"
                      ? "text-[#111110] font-semibold underline underline-offset-4 decoration-1"
                      : "text-[#595854] hover:text-[#111110]"
                  }`}
                >
                  Now
                </Link>
              </li>
              <li>
                <Link
                  href="/booth"
                  onClick={() => triggerHaptic("light")}
                  aria-current={pathname === "/booth" ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 transition-colors duration-[150ms] ${
                    pathname === "/booth"
                      ? "text-[#111110] font-semibold underline underline-offset-4 decoration-1"
                      : "text-[#595854] hover:text-[#111110]"
                  }`}
                >
                  <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{lang === "th" ? "ตู้ถ่ายรูป" : "Photo Booth"}</span>
                </Link>
              </li>
              <li>
                <a
                  href="/resume.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic("light")}
                  className="inline-flex items-center gap-1.5 text-[#595854] hover:text-[#111110] transition-colors duration-[150ms] group"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{lang === "th" ? "เรซูเม่" : "Resume"}</span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 opacity-70 group-hover:opacity-100 transition-opacity"
                    aria-hidden="true"
                  />
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Inquiries & Social */}
          <div className="space-y-3">
            <h2 className="font-sans text-xs font-semibold text-[#111110]">
              {lang === "th" ? "ติดต่อและติดตาม" : "Contact"}
            </h2>
            <ul className="space-y-2.5">
              <li>
                {!isEmailRevealed ? (
                  <button
                    onClick={handleRevealAndCopyEmail}
                    type="button"
                    className="inline-flex items-center gap-2 text-[#595854] hover:text-[#111110] active:scale-[0.97] transition-[color,transform] duration-[150ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {lang === "th" ? "คลิกเพื่อดูอีเมล" : "Click to reveal email"}
                    </span>
                  </button>
                ) : (
                  <a
                    href={`mailto:${revealedEmail || getContactEmail()}`}
                    onClick={() => {
                      triggerHaptic("light");
                      trackContactReveal("site_footer_mailto", "email");
                    }}
                    className="inline-flex items-center gap-2 text-[#111110] hover:text-[#9E4F00] transition-colors duration-[150ms] break-all"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0 text-[#595854]" aria-hidden="true" />
                    <span className="break-all">
                      {revealedEmail || getContactEmail()}
                    </span>
                  </a>
                )}
                <span className="sr-only" aria-live="polite">
                  {copied
                    ? lang === "th"
                      ? "คัดลอกอีเมลไปยังคลิปบอร์ดแล้ว"
                      : "Email copied to clipboard"
                    : ""}
                </span>
              </li>
              <li>
                <a
                  href="https://www.instagram.com/beamingmotion"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic("light")}
                  className="inline-flex items-center gap-2 text-[#595854] hover:text-[#111110] transition-colors duration-[150ms]"
                >
                  <Instagram className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Instagram @beamingmotion</span>
                </a>
              </li>
              <li>
                <a
                  href="https://x.com/beamingmotion"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic("light")}
                  className="inline-flex items-center gap-2 text-[#595854] hover:text-[#111110] transition-colors duration-[150ms]"
                >
                  <TwitterXIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>X @beamingmotion</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Utility & Copyright Colophon */}
        <div className="pt-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <p className="font-sans text-xs text-[#595854]">
            © 2026 Chakarin Limudom. All rights reserved.
          </p>
          <p className="font-sans text-xs text-[#595854]">
            <span className="font-medium text-[#111110]">chakarin.pics</span>
            <span className="mx-2 text-[#595854]" aria-hidden="true">·</span>
            <span>Bangkok, Thailand</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
