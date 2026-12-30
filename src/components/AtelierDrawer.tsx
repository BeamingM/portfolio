"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import BrandMark from "./BrandMark";
import { getContactEmail, siteProfile } from "@/config/gallery";
import { triggerHaptic } from "@/utils/haptics";
import { trackContactReveal } from "@/utils/analytics";
import {
  ArrowRight,
  Camera,
  Clock,
  ExternalLink,
  FileText,
  Mail,
  X,
} from "lucide-react";
import { InstagramIcon, TwitterXIcon } from "./SocialIcons";
import { useLanguage } from "@/context/LanguageContext";

interface AtelierDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeSection?: string;
  onSelectSection?: (sectionId: string) => void;
}

export default function AtelierDrawer({
  isOpen,
  onClose,
  activeSection = "all",
  onSelectSection,
}: AtelierDrawerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { lang, t } = useLanguage();
  const [isEmailRevealed, setIsEmailRevealed] = useState(false);
  const [revealedEmail, setRevealedEmail] = useState("");
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pointerDownOutsideRef = useRef(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  // Synchronize native <dialog> showModal()/close() with React state (zero body overflow lock)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Progressive-enhancement coordinate light-dismiss fallback when `closedby` is unsupported
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const isOutsideDialog = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownOutsideRef.current = dialog.open && isOutsideDialog(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (dialog.open && pointerDownOutsideRef.current && isOutsideDialog(e)) {
        triggerHaptic("light");
        dialog.close();
      }
      pointerDownOutsideRef.current = false;
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, []);

  const handleRevealAndCopyEmail = () => {
    const email = getContactEmail();
    setRevealedEmail(email);
    setIsEmailRevealed(true);
    navigator.clipboard?.writeText?.(email)?.catch(() => {});
    triggerHaptic("success");
    setCopied(true);
    trackContactReveal("atelier_drawer", "email");
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = setTimeout(() => setCopied(false), 2400);
  };

  const handleClose = () => {
    triggerHaptic("light");
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    } else {
      onClose();
    }
  };

  const handleCategoryClick = (catId: string) => {
    triggerHaptic("light");
    if (onSelectSection) {
      onSelectSection(catId);
      handleClose();
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = setTimeout(() => {
        const anchor = document.getElementById("photos-archive");
        if (anchor) {
          const reduced = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
          ).matches;
          anchor.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
        }
      }, 150);
    } else {
      handleClose();
      router.push(catId === "all" ? "/" : `/?section=${catId}`);
    }
  };


  const categoryItems = [
    { id: "all", label: "All", labelTh: "ทั้งหมด" },
    { id: "personal", label: "Personal", labelTh: "ภาพส่วนตัว" },
    { id: "tu-photo", label: "TU Photo", labelTh: "กิจกรรม มธ." },
    { id: "psctu", label: "PSC.TU", labelTh: "PSC.TU" },
  ];


  return (
    <dialog
      ref={dialogRef}
      id="atelier-drawer"
      closedby="any"
      aria-labelledby="atelier-drawer-title"
      onCancel={() => {
        triggerHaptic("light");
        if (isOpen) onClose();
      }}
      onClose={() => {
        if (isOpen) onClose();
      }}
      className="atelier-drawer-dialog fixed inset-y-0 right-0 left-auto ml-auto mr-0 my-0 p-0 border-0 bg-transparent w-[88vw] sm:w-[400px] max-w-md h-[100svh] max-h-none z-[60] overscroll-contain"
    >
      <aside
        onWheel={(e) => e.stopPropagation()}
        style={{ overscrollBehavior: "contain" }}
        className="w-full h-[100svh] bg-[#F8F8F6] border-l border-black/[0.09] text-[#111110] flex flex-col justify-between p-5 sm:p-7 shadow-[-12px_0_40px_rgba(17,17,16,0.1)] rounded-none overflow-y-auto overscroll-contain"
      >
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-black/[0.09]">
            <BrandMark alwaysCollapseSecondary={true} />
            <button
              onClick={handleClose}
              type="button"
              className="w-10 h-10 shrink-0 rounded-full border border-black/[0.09] bg-white text-[#111110] hover:bg-[#111110] hover:text-[#F8F8F6] hover:border-[#111110] transition-[color,background-color,border-color,transform] duration-[150ms] cursor-pointer flex items-center justify-center active:scale-[0.96]"
              aria-label={
                lang === "th" ? "ปิดหน้าต่างโปรไฟล์" : "Close profile panel"
              }
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* 1. Series Archive Inset Rows */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#595854]">
              {lang === "th" ? "หมวดภาพถ่าย" : "Archive"}
            </div>
            <div className="rounded-lg bg-[#EFEFE9]/75 border border-black/[0.06] divide-y divide-black/[0.06] overflow-hidden">
              {categoryItems.map((cat) => {
                const isActive = activeSection === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => handleCategoryClick(cat.id)}
                    type="button"
                    aria-pressed={isActive}
                    aria-current={pathname === "/" && isActive ? "true" : undefined}
                    className={`w-full flex items-center justify-between gap-2.5 px-3.5 min-h-[42px] text-sm font-sans transition-[color,background-color] duration-[150ms] text-left cursor-pointer ${
                      isActive
                        ? "bg-[#111110] text-[#F8F8F6] font-medium"
                        : "bg-transparent text-[#111110] hover:bg-black/[0.04]"
                    }`}
                  >
                    <span>{lang === "th" ? cat.labelTh : cat.label}</span>
                    {isActive && (
                      <ArrowRight
                        className="w-3.5 h-3.5 shrink-0 opacity-85"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. View Mode Switcher (when wired to gallery page) */}

          {/* 3. Artist Identity & Authentic Bio */}
          <div className="pt-5 border-t border-black/[0.09] space-y-2.5 text-left">
            <div className="space-y-0.5">
              <h2
                id="atelier-drawer-title"
                className="font-sans font-bold text-2xl text-[#111110] tracking-[-0.02em] leading-tight text-left"
              >
                จักริน ลิ้มป์อุดม
              </h2>
              <div className="font-sans text-xs text-[#595854]">
                Chakarin Limudom ·{" "}
                <span className="font-serif italic text-[14px]">
                  BeamingMotion
                </span>
              </div>
            </div>
            <div className="font-sans text-xs font-medium text-[#9E4F00]">
              Photographer based in Bangkok
            </div>
            <p className="font-sans text-sm leading-[1.6] text-[#111110]/85 text-left text-pretty">
              {lang === "en" ? (
                <>
                  I started taking photos because I like catching people as they
                  actually live, not counting to three while they pose for the
                  lens. Pressing the shutter is just how I hold on to ordinary
                  instants before they pass. Most of the time I am wandering
                  around, watching, and trying to blend in while{" "}
                  <span className="whitespace-nowrap">holding a camera :)</span>
                </>
              ) : (
                <>
                  เริ่มถ่ายรูปเพราะชอบจังหวะเผลอๆ เวลาคนกำลังใช้ชีวิตมากกว่าให้มายืนนับหนึ่งสองสามแล้วเก๊กใส่กล้อง
                  ส่วนตัวแล้ว การกดชัตเตอร์ก็แค่วิธีเก็บโมเมนต์ธรรมดาๆ
                  ที่ผ่านมาแล้วก็ผ่านไป ส่วนเวลาที่เหลือก็หมดไปกับการเดินดูนู่นดูนี่เรื่อยเปื่อย
                  แล้วพยายามทำตัวให้กลมกลืนที่สุด
                  <span className="whitespace-nowrap">เวลาถือกล้อง :)</span>
                </>
              )}
            </p>

            {/* Pure Brand Emblems */}
            <div className="pt-2 flex items-center gap-4">
              <Image
                src="/brand/tuphoto-logo-black.png"
                alt="TU PHOTO"
                width={28}
                height={28}
                unoptimized
                className="h-6 w-auto object-contain opacity-85 hover:opacity-100 transition-opacity"
              />
              <Image
                src="/brand/ตรากน.png"
                alt="กน."
                width={28}
                height={28}
                unoptimized
                className="h-6 w-auto object-contain opacity-90 hover:opacity-100 transition-opacity"
              />
            </div>
          </div>

          {/* 4. Direct Inquiries & Channels */}
          <div className="pt-5 border-t border-black/[0.09] space-y-2">
            <div className="text-xs font-medium text-[#595854]">
              {t("getInTouch")}
            </div>

            <div className="rounded-lg bg-[#EFEFE9]/65 border border-black/[0.06] divide-y divide-black/[0.06] overflow-hidden text-sm">
              {/* Email Row (Runtime Obfuscated) */}
              {!isEmailRevealed ? (
                <button
                  onClick={handleRevealAndCopyEmail}
                  type="button"
                  className="w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 hover:bg-black/[0.03] transition-colors duration-[150ms] group cursor-pointer text-left"
                >
                  <span className="flex items-center gap-2.5 text-[#111110] font-medium text-xs sm:text-[13px] group-hover:text-[#9E4F00] transition-colors">
                    <Mail
                      className="w-3.5 h-3.5 shrink-0 text-[#595854] group-hover:text-[#9E4F00] transition-colors"
                      aria-hidden="true"
                    />
                    <span>
                      {lang === "th"
                        ? "คลิกเพื่อดูและคัดลอกอีเมล"
                        : "Click to reveal email"}
                    </span>
                  </span>
                </button>
              ) : (
                <a
                  href={`mailto:${revealedEmail || getContactEmail()}`}
                  onClick={() => {
                    triggerHaptic("light");
                    trackContactReveal("atelier_drawer_mailto", "email");
                  }}
                  className="min-h-[44px] flex items-center gap-2.5 px-3.5 py-2.5 text-[#111110] font-medium text-xs sm:text-[13px] hover:text-[#9E4F00] transition-colors"
                >
                  <Mail
                    className="w-3.5 h-3.5 shrink-0 text-[#595854]"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {revealedEmail || getContactEmail()}
                  </span>
                </a>
              )}

              {/* X / Twitter */}
              <a
                href="https://x.com/beamingmotion"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] flex items-center justify-between px-3.5 py-2.5 hover:bg-black/[0.03] transition-colors duration-[150ms] group"
              >
                <span className="flex items-center gap-2.5 text-[#111110] font-medium text-xs sm:text-[13px]">
                  <TwitterXIcon
                    className="w-3.5 h-3.5 text-[#595854] group-hover:text-[#111110] transition-colors"
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[11px] text-[#595854]">X</span>
                </span>{" "}
                <span className="font-medium text-xs sm:text-[13px] text-[#111110]">@beamingmotion</span>
              </a>

              {/* Instagram */}
              <a
                href={siteProfile.contact.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] flex items-center justify-between px-3.5 py-2.5 hover:bg-black/[0.03] transition-colors duration-[150ms] group"
              >
                <span className="flex items-center gap-2.5 text-[#111110] font-medium text-xs sm:text-[13px]">
                  <InstagramIcon
                    className="w-3.5 h-3.5 text-[#595854] group-hover:text-[#111110] transition-colors"
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[11px] text-[#595854]">
                    Instagram
                  </span>
                </span>{" "}
                <span className="font-medium text-xs sm:text-[13px] text-[#111110]">
                  @{siteProfile.contact.instagram}
                </span>
              </a>

              {/* Now */}
              <Link
                href="/now"
                onClick={handleClose}
                aria-current={pathname === "/now" ? "page" : undefined}
                className={`min-h-[44px] flex items-center justify-between px-3.5 py-2.5 hover:bg-black/[0.03] transition-colors duration-[150ms] group ${
                  pathname === "/now" || activeSection === "now" ? "bg-black/[0.04]" : ""
                }`}
              >
                <div className="flex items-center gap-2.5 text-[#111110] font-medium text-xs sm:text-[13px]">
                  <Clock
                    className="w-3.5 h-3.5 text-[#595854] group-hover:text-[#111110] transition-colors"
                    aria-hidden="true"
                  />
                  <span>Now</span>
                </div>
                <ArrowRight
                  className="w-3.5 h-3.5 text-[#595854] group-hover:text-[#111110] transition-colors"
                  aria-hidden="true"
                />
              </Link>

              {/* Photo Booth */}
              <Link
                href="/booth"
                onClick={handleClose}
                aria-current={pathname === "/booth" ? "page" : undefined}
                className={`min-h-[44px] flex items-center justify-between px-3.5 py-2.5 hover:bg-black/[0.03] transition-colors duration-[150ms] group ${
                  pathname === "/booth" ? "bg-black/[0.04]" : ""
                }`}
              >
                <div className="flex items-center gap-2.5 text-[#111110] font-medium text-xs sm:text-[13px]">
                  <Camera
                    className="w-3.5 h-3.5 text-[#595854] group-hover:text-[#111110] transition-colors"
                    aria-hidden="true"
                  />
                  <span>{lang === "th" ? "ตู้ถ่ายรูป" : "Photo Booth"}</span>
                </div>
                <ArrowRight
                  className="w-3.5 h-3.5 text-[#595854] group-hover:text-[#111110] transition-colors"
                  aria-hidden="true"
                />
              </Link>

              {/* Resume */}
              <a
                href="/resume.pdf"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => triggerHaptic("light")}
                className="min-h-[44px] flex items-center justify-between px-3.5 py-2.5 hover:bg-black/[0.03] transition-colors duration-[150ms] group"
              >
                <div className="flex items-center gap-2.5 text-[#111110] font-medium text-xs sm:text-[13px]">
                  <FileText
                    className="w-3.5 h-3.5 text-[#595854] group-hover:text-[#111110] transition-colors"
                    aria-hidden="true"
                  />
                  <span>{lang === "th" ? "เรซูเม่" : "Resume"}</span>
                </div>
                <ExternalLink
                  className="w-3.5 h-3.5 text-[#595854] group-hover:text-[#111110] transition-colors"
                  aria-hidden="true"
                />
              </a>
            </div>
            <span className="sr-only" aria-live="polite">
              {copied
                ? lang === "th"
                  ? "คัดลอกอีเมลไปยังคลิปบอร์ดแล้ว"
                  : "Email copied to clipboard"
                : ""}
            </span>
          </div>
        </div>

        {/* Bottom Utility: About Link */}
        <div className="pt-5 mt-6 border-t border-black/[0.09] flex items-center justify-between gap-3">
          <Link
            href="/about"
            onClick={handleClose}
            aria-current={pathname === "/about" ? "page" : undefined}
            className={`text-xs font-sans font-medium underline underline-offset-4 transition-colors ${
              pathname === "/about" || activeSection === "about"
                ? "text-[#111110]"
                : "text-[#595854] hover:text-[#111110]"
            }`}
          >
            {lang === "th" ? "เกี่ยวกับ" : "About"}
          </Link>
        </div>
      </aside>
    </dialog>
  );
}
