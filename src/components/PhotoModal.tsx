"use client";

import {
  useEffect,
  useState,
  useRef,
  useCallback,
  MutableRefObject,
  CSSProperties,
} from "react";
import Image from "next/image";
import { PhotoItem, galleryItems } from "@/config/gallery";
import {
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Info,
  Link2,
} from "lucide-react";
import { triggerHaptic } from "@/utils/haptics";
import { useLanguage } from "@/context/LanguageContext";

interface WebKitGestureEvent extends UIEvent {
  scale: number;
  rotation: number;
}

export interface PhotoModalProps {
  photo: PhotoItem | null;
  photos?: PhotoItem[];
  onClose: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  onSelectPhoto?: (photo: PhotoItem) => void;
  currentIndex?: number;
  totalCount?: number;
  isTransitioning?: boolean;
}

interface PhotoModalDialogProps {
  photo: PhotoItem;
  photos?: PhotoItem[];
  isActive: boolean;
  onClose: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  onSelectPhoto?: (photo: PhotoItem) => void;
  currentIndex?: number;
  totalCount?: number;
  isTransitioning?: boolean;
  zoomControlRef: MutableRefObject<{ isZoomed: () => boolean; resetZoom: () => void }>;
}

const THAI_MONTH_NAMES = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
] as const;

const EN_MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const LOUPE_ZOOM_TARGET = 2.5;
const MAX_PINCH_SCALE = 5;

function getPhotoDateString(photo: PhotoItem, lang: string): string {
  const shootDate = photo.specs.shootDate;
  if (shootDate) {
    const match = shootDate.match(/^(\d{4})-(\d{2})/);
    if (match) {
      const year = match[1];
      const monthIdx = Number(match[2]) - 1;
      if (monthIdx >= 0 && monthIdx < 12) {
        return lang === "th"
          ? `${THAI_MONTH_NAMES[monthIdx]} ${year}`
          : `${EN_MONTH_NAMES[monthIdx]} ${year}`;
      }
    }
  }
  if (photo.sectionId === "tu-photo") {
    return lang === "th" ? "ตุลาคม 2026" : "October 2026";
  }
  if (photo.sectionId === "psctu") {
    return lang === "th" ? "สิงหาคม 2026" : "August 2026";
  }
  return lang === "th" ? "พฤษภาคม 2026" : "May 2026";
}

function getFocalLengthDisplay(photo: PhotoItem): string | null {
  const focal = photo.specs.focalLength?.trim();
  return focal && focal.length > 0 ? focal : null;
}

function getApertureNumber(aperture: string): string {
  return aperture ? aperture.replace(/^[fFƒ]\//, "") : "—";
}

function getIsoValue(iso: number | string): string {
  if (typeof iso === "number") return String(iso);
  return iso.replace(/^ISO\s*/i, "");
}

function getOrientationLabel(orientation: PhotoItem["orientation"], lang: string): string {
  if (orientation === "portrait") {
    return lang === "th" ? "แนวตั้ง" : "Portrait";
  }
  return lang === "th" ? "แนวนอน" : "Landscape";
}

/**
 * Scoped Darkroom Loupe motion & micro-interaction styles:
 * - transitions-dev 06-modal open/close asymmetry (250ms in from scale 0.96 -> 150ms quiet out)
 * - transitions-dev 07-panel-reveal split inspection rail (400ms open / 350ms close)
 * - transitions-dev 09-icon-swap (ZoomIn <-> ZoomOut)
 * - transitions-dev 10-success-check (calibrated path length = 25 for Copy Link confirmation)
 * - transitions-dev 36-number-subtle-change / t-number-roll (per-digit frame counter roll)
 * - Dial tick bars animating strictly via transform: scaleY() (never height)
 * - Hover highlights gated behind @media (hover: hover) and (pointer: fine)
 * - Full @media (prefers-reduced-motion: reduce) fallbacks
 */
const LOUPE_STYLES = `
dialog#photo-modal.photo-modal-dialog {
  background: transparent;
  opacity: 0;
  transform: scale(0.96);
  transform-origin: center center;
  transition:
    opacity var(--t-duration-quick, 150ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    transform var(--t-duration-quick, 150ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    overlay var(--t-duration-quick, 150ms) allow-discrete,
    display var(--t-duration-quick, 150ms) allow-discrete;
}
dialog#photo-modal.photo-modal-dialog[open] {
  display: flex;
  flex-direction: column;
  opacity: 1;
  transform: scale(1);
  transition:
    opacity var(--t-duration-fast, 250ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    transform var(--t-duration-fast, 250ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    overlay var(--t-duration-fast, 250ms) allow-discrete,
    display var(--t-duration-fast, 250ms) allow-discrete;
}
dialog#photo-modal.photo-modal-dialog::backdrop {
  background: rgba(13, 13, 12, 0.96);
  opacity: 0;
  transition:
    opacity var(--t-duration-quick, 150ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    overlay var(--t-duration-quick, 150ms) allow-discrete,
    display var(--t-duration-quick, 150ms) allow-discrete;
}
dialog#photo-modal.photo-modal-dialog[open]::backdrop {
  opacity: 1;
  transition:
    opacity var(--t-duration-fast, 250ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    overlay var(--t-duration-fast, 250ms) allow-discrete,
    display var(--t-duration-fast, 250ms) allow-discrete;
}
@starting-style {
  dialog#photo-modal.photo-modal-dialog[open] {
    opacity: 0;
    transform: scale(0.96);
  }
  dialog#photo-modal.photo-modal-dialog[open]::backdrop {
    opacity: 0;
  }
}

.loupe-split-rail {
  width: 0;
  opacity: 0;
  border-left-width: 0;
  transition:
    width var(--t-duration-medium, 350ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    opacity var(--t-duration-medium, 350ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.loupe-split-rail[data-open="true"] {
  width: 360px;
  opacity: 1;
  border-left-width: 1px;
  transition:
    width var(--t-duration-slow, 400ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    opacity var(--t-duration-slow, 400ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1));
}
@media (min-width: 1280px) {
  .loupe-split-rail[data-open="true"] {
    width: 376px;
  }
}
.loupe-split-rail-inner {
  transform: translateX(20px);
  opacity: 0;
  filter: blur(2px);
  transition:
    transform var(--t-duration-medium, 350ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    opacity var(--t-duration-medium, 350ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    filter var(--t-duration-medium, 350ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.loupe-split-rail[data-open="true"] .loupe-split-rail-inner {
  transform: translateX(0);
  opacity: 1;
  filter: blur(0);
  transition:
    transform var(--t-duration-slow, 400ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    opacity var(--t-duration-slow, 400ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    filter var(--t-duration-slow, 400ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1));
}

.loupe-sheet-scrim {
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--t-duration-quick, 150ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.loupe-sheet-scrim[data-open="true"] {
  opacity: 1;
  pointer-events: auto;
  transition: opacity var(--t-duration-fast, 250ms) var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.loupe-bottom-sheet {
  transform: translate3d(0, 100%, 0);
  pointer-events: none;
  transition: transform var(--t-duration-medium, 350ms) var(--t-ease-drawer, cubic-bezier(0.32, 0.72, 0, 1));
}
.loupe-bottom-sheet[data-open="true"] {
  transform: translate3d(0, 0, 0);
  pointer-events: auto;
  transition: transform var(--t-duration-slow, 400ms) var(--t-ease-drawer, cubic-bezier(0.32, 0.72, 0, 1));
}
.loupe-bottom-sheet[data-dragging="true"] {
  transition: none !important;
}

.loupe-icon-swap {
  position: relative;
  display: inline-grid;
  place-items: center;
}
.loupe-icon-swap .loupe-icon {
  grid-area: 1 / 1;
  transition:
    opacity var(--t-duration-fast, 250ms) ease-in-out,
    filter var(--t-duration-fast, 250ms) ease-in-out,
    transform var(--t-duration-fast, 250ms) ease-in-out;
}
.loupe-icon-swap[data-state="a"] .loupe-icon[data-icon="a"],
.loupe-icon-swap[data-state="b"] .loupe-icon[data-icon="b"] {
  opacity: 1;
  filter: blur(0);
  transform: scale(1);
}
.loupe-icon-swap[data-state="a"] .loupe-icon[data-icon="b"],
.loupe-icon-swap[data-state="b"] .loupe-icon[data-icon="a"] {
  opacity: 0;
  filter: blur(2px);
  transform: scale(0.4);
}

.loupe-success-check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transform-origin: center;
}
.loupe-success-check svg {
  display: block;
  overflow: visible;
}
.loupe-success-check svg path {
  stroke-dasharray: 25;
  stroke-dashoffset: 25;
}
.loupe-success-check[data-state="in"] {
  animation:
    loupe-check-fade 360ms cubic-bezier(0.22, 1, 0.36, 1) forwards,
    loupe-check-rotate 380ms cubic-bezier(0.22, 1, 0.36, 1) forwards,
    loupe-check-bob 420ms cubic-bezier(0.34, 1.35, 0.64, 1) forwards;
}
.loupe-success-check[data-state="in"] svg path {
  animation: loupe-check-draw 380ms cubic-bezier(0.22, 1, 0.36, 1) 80ms forwards;
}
@keyframes loupe-check-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes loupe-check-rotate {
  from { transform: rotate(28deg); }
  to { transform: rotate(0deg); }
}
@keyframes loupe-check-bob {
  from { translate: 0 5px; }
  to { translate: 0 0; }
}
@keyframes loupe-check-draw {
  to { stroke-dashoffset: 0; }
}

.loupe-digit-slot {
  position: relative;
  display: inline-block;
  overflow: visible;
}
.loupe-digit-new {
  display: inline-block;
  animation: loupe-digit-in 200ms var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
.loupe-digit-old {
  position: absolute;
  inset: 0;
  text-align: center;
  pointer-events: none;
  animation: loupe-digit-out 200ms var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
@keyframes loupe-digit-in {
  from {
    transform: translateY(calc(0.26em * var(--loupe-num-dir, 1)));
    opacity: 0;
    filter: blur(1.5px);
  }
  to {
    transform: translateY(0);
    opacity: 1;
    filter: blur(0);
  }
}
@keyframes loupe-digit-out {
  from {
    transform: translateY(0);
    opacity: 1;
    filter: blur(0);
  }
  to {
    transform: translateY(calc(0.26em * var(--loupe-num-dir, 1) * -1));
    opacity: 0;
    filter: blur(1.5px);
  }
}

.loupe-tick-bar {
  display: block;
  width: 2px;
  height: 20px;
  transform-origin: bottom center;
  transition:
    transform 140ms var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)),
    background-color 140ms ease;
}

@keyframes loupe-plate-fade {
  from { opacity: 0.72; }
  to { opacity: 1; }
}
.loupe-plate-fade {
  animation: loupe-plate-fade 150ms var(--t-ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}

@media (hover: hover) and (pointer: fine) {
  .loupe-btn-hover:hover {
    background-color: rgba(255, 255, 255, 0.14);
    color: #F2F2EE;
  }
  .loupe-close-hover:hover {
    background-color: #F2F2EE;
    color: #0D0D0C;
    border-color: #F2F2EE;
  }
  .loupe-nav-hover:hover {
    background-color: #F2F2EE;
    color: #0D0D0C;
    border-color: #F2F2EE;
  }
  .loupe-copy-hover:hover {
    background-color: #2B2B28;
    border-color: rgba(255, 255, 255, 0.22);
  }
}

@media (prefers-reduced-motion: reduce) {
  dialog#photo-modal.photo-modal-dialog,
  dialog#photo-modal.photo-modal-dialog::backdrop,
  .loupe-split-rail,
  .loupe-split-rail-inner,
  .loupe-sheet-scrim,
  .loupe-bottom-sheet,
  .loupe-icon-swap .loupe-icon,
  .loupe-tick-bar {
    transition: none !important;
  }
  .loupe-success-check,
  .loupe-success-check svg path,
  .loupe-digit-new,
  .loupe-digit-old,
  .loupe-plate-fade {
    animation: none !important;
  }
  .loupe-success-check {
    opacity: 1 !important;
  }
  .loupe-success-check svg path {
    stroke-dashoffset: 0 !important;
  }
  .loupe-digit-old {
    display: none !important;
  }
}
`;

function AnimatedCheckIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <span className="loupe-success-check t-check-draw" data-state="in" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
      >
        <path d="M4 12.5 L9.5 18 L20 6.5" />
      </svg>
    </span>
  );
}

function PhotoModalDialog({
  photo,
  photos,
  isActive,
  onClose,
  onNext,
  onPrev,
  onSelectPhoto,
  currentIndex,
  totalCount,
  isTransitioning,
  zoomControlRef,
}: PhotoModalDialogProps) {
  const { lang } = useLanguage();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const modalSurfaceRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const scrubberTrackRef = useRef<HTMLDivElement>(null);
  const shieldPointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const stagePointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const lastZoomToggleRef = useRef<{ time: number; zoomedIn: boolean }>({
    time: 0,
    zoomedIn: false,
  });
  const allowProgrammaticCopyRef = useRef<boolean>(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastNavTimeRef = useRef<number>(0);

  // Move focus cleanly to close button when photo modal content mounts inside <dialog>
  useEffect(() => {
    if (!isActive) return;
    const rafId = requestAnimationFrame(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(rafId);
  }, [isActive]);

  // High-performance transform state (Scale & Pan Offset)
  const [transform, setTransform] = useState({ scale: 1, x: 0, y: 0 });
  const [isTransforming, setIsTransforming] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Info panel state: Desktop 70/30 Split Rail (>= lg) & Mobile Darkroom Bottom Sheet (< lg)
  // Defaults to false so >85% of the viewport stays dedicated strictly to the raw unframed photograph
  const [showInfo, setShowInfo] = useState<boolean>(false);

  // Copy link confirmation state
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied">("idle");
  const [copySeq, setCopySeq] = useState<number>(0);

  // Dial Tick Scrubber state
  const [hoveredTickIdx, setHoveredTickIdx] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const isScrubbingRef = useRef<boolean>(false);
  const lastScrubbedIdxRef = useRef<number>(-1);

  // Frame navigation cadence: instant 0ms on rapid keyboard repeat or dial drag-scrubbing
  const [isInstantNav, setIsInstantNav] = useState<boolean>(true);

  // Interactive swipe-down to dismiss state
  const [dismissY, setDismissY] = useState(0);
  const [isDismissDragging, setIsDismissDragging] = useState(false);
  const [isDismissSnapping, setIsDismissSnapping] = useState(false);
  const dismissYRef = useRef(0);
  const gestureDirectionRef = useRef<"none" | "horizontal" | "vertical">("none");

  // Mobile bottom sheet drag-to-dismiss state
  const [sheetDragY, setSheetDragY] = useState(0);
  const [isSheetDragging, setIsSheetDragging] = useState(false);
  const sheetDragStartRef = useRef<{ y: number; time: number } | null>(null);
  const sheetDragYRef = useRef(0);

  // Mutable refs to prevent stale closures during high-frequency RAF wheel/touch events
  const scaleRef = useRef<number>(1);
  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const transformTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDraggingRef = useRef<boolean>(false);
  const dragStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number }>({
    clientX: 0,
    clientY: 0,
    panX: 0,
    panY: 0,
  });

  const touchStateRef = useRef<{
    initialDist?: number;
    initialScale?: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    startTime: number;
  } | null>(null);

  const isZoomed = transform.scale > 1.05;

  const activeList = photos && photos.length > 0 ? photos : galleryItems;
  const computedTotal = totalCount && totalCount > 0 ? totalCount : activeList.length;
  const computedIndex =
    typeof currentIndex === "number" && currentIndex >= 1 && currentIndex <= computedTotal
      ? currentIndex
      : Math.max(1, activeList.findIndex((p) => p.id === photo.id) + 1);
  const activeIdx = Math.max(0, Math.min(activeList.length - 1, computedIndex - 1));
  const paddedIndex = String(computedIndex).padStart(2, "0");
  const paddedTotal = String(computedTotal).padStart(2, "0");

  // Subtle per-digit roll state (36-number-subtle-change / t-number-roll)
  const [counterAnim, setCounterAnim] = useState<{
    prevStr: string;
    currStr: string;
    dir: 1 | -1;
    seq: number;
    instant: boolean;
  }>(() => ({
    prevStr: paddedIndex,
    currStr: paddedIndex,
    dir: 1,
    seq: 0,
    instant: true,
  }));

  if (paddedIndex !== counterAnim.currStr) {
    const prevNum = Number(counterAnim.currStr) || 0;
    setCounterAnim({
      prevStr: counterAnim.currStr,
      currStr: paddedIndex,
      dir: computedIndex >= prevNum ? 1 : -1,
      seq: counterAnim.seq + 1,
      instant: isInstantNav,
    });
  }

  // Reset zoom, dismiss & copy state whenever navigating between photos (render-phase state adjustment)
  const [prevPhotoId, setPrevPhotoId] = useState(photo.id);
  const [prevIsActive, setPrevIsActive] = useState(isActive);
  if (prevIsActive !== isActive) {
    setPrevIsActive(isActive);
    if (isActive) {
      setShowInfo(false);
    }
  }
  if (prevPhotoId !== photo.id) {
    setPrevPhotoId(photo.id);
    setTransform({ scale: 1, x: 0, y: 0 });
    setIsTransforming(false);
    setIsDragging(false);
    setDismissY(0);
    setIsDismissDragging(false);
    setIsDismissSnapping(false);
    setCopyStatus("idle");
  }

  // Synchronize mutable refs on photo change outside render phase
  useEffect(() => {
    scaleRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    dismissYRef.current = 0;
    gestureDirectionRef.current = "none";
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, [photo.id]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (transformTimeoutRef.current) clearTimeout(transformTimeoutRef.current);
    };
  }, []);

  // Predictive image prefetching for adjacent images (currentIndex ± 1)
  useEffect(() => {
    if (typeof window === "undefined" || !isActive) return;
    const list = photos && photos.length > 0 ? photos : galleryItems;
    const curIdx = list.findIndex((p) => p.id === photo.id);
    if (curIdx === -1) return;

    const nextPhoto = list[(curIdx + 1) % list.length];
    const prevPhoto = list[(curIdx - 1 + list.length) % list.length];

    [nextPhoto?.src, prevPhoto?.src].filter(Boolean).forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, [photo.id, photos, isActive]);

  // Silent protection: intercept copy event while lightbox is open (except programmatic Copy Link fallback)
  useEffect(() => {
    const handleCopy = (e: ClipboardEvent) => {
      if (!isActive || allowProgrammaticCopyRef.current) return;
      e.preventDefault();
    };
    window.addEventListener("copy", handleCopy);
    return () => window.removeEventListener("copy", handleCopy);
  }, [isActive]);

  const clampPan = useCallback((x: number, y: number, scale: number) => {
    if (scale <= 1.02) return { x: 0, y: 0 };
    const stage = stageRef.current;
    const imgBox = imageContainerRef.current;
    const stageW = stage?.clientWidth || window.innerWidth * 0.88;
    const stageH = stage?.clientHeight || window.innerHeight * 0.78;
    const baseW = imgBox?.offsetWidth || stageW * 0.8;
    const baseH = imgBox?.offsetHeight || stageH * 0.8;
    const maxX = Math.max(0, (baseW * scale - stageW) / 2);
    const maxY = Math.max(0, (baseH * scale - stageH) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  }, []);

  // Re-clamp zoomed pan when desktop split rail opens or closes
  useEffect(() => {
    if (scaleRef.current <= 1.02) return;
    const timer = setTimeout(() => {
      const clamped = clampPan(panRef.current.x, panRef.current.y, scaleRef.current);
      panRef.current = clamped;
      setTransform((prev) => ({ ...prev, x: clamped.x, y: clamped.y }));
    }, 420);
    return () => clearTimeout(timer);
  }, [showInfo, clampPan]);

  const resetZoom = useCallback(() => {
    triggerHaptic("light");
    scaleRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    lastZoomToggleRef.current = { time: Date.now(), zoomedIn: false };
    setTransform({ scale: 1, x: 0, y: 0 });
    setIsTransforming(false);
    setIsDismissSnapping(false);
  }, []);

  const toggleZoom = useCallback(() => {
    triggerHaptic("light");
    if (scaleRef.current > 1.05) {
      resetZoom();
    } else {
      scaleRef.current = LOUPE_ZOOM_TARGET;
      panRef.current = { x: 0, y: 0 };
      lastZoomToggleRef.current = { time: Date.now(), zoomedIn: true };
      setTransform({ scale: LOUPE_ZOOM_TARGET, x: 0, y: 0 });
      setIsTransforming(false);
      setIsDismissSnapping(false);
    }
  }, [resetZoom]);

  // Zoom to specific client coordinates (1x <-> 2.5x)
  const zoomToPoint = useCallback(
    (clientX: number, clientY: number) => {
      if (scaleRef.current > 1.05) {
        resetZoom();
      } else {
        triggerHaptic("light");
        const stage = stageRef.current;
        let targetX = 0;
        let targetY = 0;
        if (stage) {
          const rect = stage.getBoundingClientRect();
          const clickX = clientX - (rect.left + rect.width / 2);
          const clickY = clientY - (rect.top + rect.height / 2);
          targetX = -clickX * (LOUPE_ZOOM_TARGET - 1);
          targetY = -clickY * (LOUPE_ZOOM_TARGET - 1);
        }
        scaleRef.current = LOUPE_ZOOM_TARGET;
        const clamped = clampPan(targetX, targetY, LOUPE_ZOOM_TARGET);
        panRef.current = clamped;
        lastZoomToggleRef.current = { time: Date.now(), zoomedIn: true };
        setTransform({ scale: LOUPE_ZOOM_TARGET, x: clamped.x, y: clamped.y });
        setIsTransforming(false);
        setIsDismissSnapping(false);
      }
    },
    [resetZoom, clampPan]
  );

  // Copy direct deep link (?photo=<id>) with animated check feedback
  const handleCopyLink = useCallback(async () => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("photo", photo.id);
    const shareUrl = url.toString();

    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        allowProgrammaticCopyRef.current = true;
        const textarea = document.createElement("textarea");
        textarea.value = shareUrl;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        textarea.style.pointerEvents = "none";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        copied = true;
      } catch {
        copied = false;
      } finally {
        allowProgrammaticCopyRef.current = false;
      }
    }

    if (copied) {
      triggerHaptic("success");
      setCopyStatus("copied");
      setCopySeq((prev) => prev + 1);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopyStatus("idle");
      }, 2200);
    }
  }, [photo.id]);

  // Expose zoom state & reset handler to parent <dialog onCancel>
  useEffect(() => {
    zoomControlRef.current = {
      isZoomed: () => scaleRef.current > 1.05,
      resetZoom,
    };
  }, [zoomControlRef, resetZoom]);

  // Native MacBook Trackpad Pinch-to-Zoom & Two-Finger Pan Listener
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const onWheel = (e: WheelEvent) => {
      if (!isActive) return;

      // 1. MacBook Trackpad Pinch Gesture (Safari & Chromium emit wheel with e.ctrlKey === true)
      if (e.ctrlKey) {
        e.preventDefault();
        e.stopPropagation();

        const currentScale = scaleRef.current;
        const factor = Math.exp(-e.deltaY * 0.012);
        const nextScale = Math.min(Math.max(1, currentScale * factor), MAX_PINCH_SCALE);

        if (nextScale <= 1.02) {
          scaleRef.current = 1;
          panRef.current = { x: 0, y: 0 };
          setTransform({ scale: 1, x: 0, y: 0 });
          setIsTransforming(false);
          return;
        }

        const rect = stage.getBoundingClientRect();
        const cursorX = e.clientX - (rect.left + rect.width / 2);
        const cursorY = e.clientY - (rect.top + rect.height / 2);

        const ratio = nextScale / currentScale;
        const currentPan = panRef.current;
        const rawX = cursorX - (cursorX - currentPan.x) * ratio;
        const rawY = cursorY - (cursorY - currentPan.y) * ratio;
        const clamped = clampPan(rawX, rawY, nextScale);

        scaleRef.current = nextScale;
        panRef.current = clamped;
        setTransform({ scale: nextScale, x: clamped.x, y: clamped.y });
        setIsTransforming(true);

        if (transformTimeoutRef.current) clearTimeout(transformTimeoutRef.current);
        transformTimeoutRef.current = setTimeout(() => {
          setIsTransforming(false);
        }, 120);
        return;
      }

      // 2. Trackpad two-finger pan when zoomed in (scale > 1)
      if (scaleRef.current > 1.02) {
        e.preventDefault();
        e.stopPropagation();

        const clamped = clampPan(
          panRef.current.x - e.deltaX * 1.1,
          panRef.current.y - e.deltaY * 1.1,
          scaleRef.current
        );

        panRef.current = clamped;
        setTransform((prev) => ({ ...prev, x: clamped.x, y: clamped.y }));
        setIsTransforming(true);

        if (transformTimeoutRef.current) clearTimeout(transformTimeoutRef.current);
        transformTimeoutRef.current = setTimeout(() => {
          setIsTransforming(false);
        }, 120);
      }
    };

    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      stage.removeEventListener("wheel", onWheel);
    };
  }, [clampPan, isActive]);

  // Safari Native Gesture Event Listeners (gesturestart, gesturechange, gestureend)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    let gestureInitialScale = 1;

    const onGestureStart = (e: Event) => {
      if (!isActive) return;
      e.preventDefault();
      e.stopPropagation();
      gestureInitialScale = scaleRef.current;
      setIsTransforming(true);
    };

    const onGestureChange = (e: Event) => {
      if (!isActive) return;
      e.preventDefault();
      e.stopPropagation();
      const gesture = e as WebKitGestureEvent;
      const nextScale = Math.min(
        Math.max(1, gestureInitialScale * (gesture.scale || 1)),
        MAX_PINCH_SCALE
      );
      scaleRef.current = nextScale;

      if (nextScale <= 1.02) {
        panRef.current = { x: 0, y: 0 };
        setTransform({ scale: 1, x: 0, y: 0 });
      } else {
        const clamped = clampPan(panRef.current.x, panRef.current.y, nextScale);
        panRef.current = clamped;
        setTransform({ scale: nextScale, x: clamped.x, y: clamped.y });
      }
    };

    const onGestureEnd = (e: Event) => {
      if (!isActive) return;
      e.preventDefault();
      setIsTransforming(false);
      if (scaleRef.current <= 1.05) {
        scaleRef.current = 1;
        panRef.current = { x: 0, y: 0 };
        setTransform({ scale: 1, x: 0, y: 0 });
      }
    };

    stage.addEventListener("gesturestart", onGestureStart, { passive: false });
    stage.addEventListener("gesturechange", onGestureChange, { passive: false });
    stage.addEventListener("gestureend", onGestureEnd, { passive: false });

    return () => {
      stage.removeEventListener("gesturestart", onGestureStart);
      stage.removeEventListener("gesturechange", onGestureChange);
      stage.removeEventListener("gestureend", onGestureEnd);
    };
  }, [clampPan, isActive]);

  // Mouse click tracking + drag / pan when zoomed in
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    shieldPointerDownRef.current = { x: e.clientX, y: e.clientY };
    if (scaleRef.current > 1.02) {
      e.preventDefault();
      e.stopPropagation();
      isDraggingRef.current = true;
      dragStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: panRef.current.x,
        panY: panRef.current.y,
      };
      setIsDragging(true);
      setIsTransforming(true);
    }
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current || scaleRef.current <= 1.02) return;
      const dx = e.clientX - dragStartRef.current.clientX;
      const dy = e.clientY - dragStartRef.current.clientY;
      const clamped = clampPan(
        dragStartRef.current.panX + dx,
        dragStartRef.current.panY + dy,
        scaleRef.current
      );

      panRef.current = clamped;
      setTransform((prev) => ({ ...prev, x: clamped.x, y: clamped.y }));
    };

    const onMouseUp = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        setIsDragging(false);
        setIsTransforming(false);
      }
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [clampPan]);

  // Keyboard navigation & viewer shortcuts (native <dialog> handles Tab trap & Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isActive) return;

      if (
        (e.metaKey || e.ctrlKey) &&
        (e.key === "s" || e.key === "S" || e.key === "c" || e.key === "C")
      ) {
        // Silently block Save Page and Copy hotkeys
        e.preventDefault();
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      const isInteractiveFocused = Boolean(
        activeEl?.closest('button, a, input, select, textarea, [role="button"]')
      );

      if (
        e.key === "ArrowRight" ||
        (e.key === " " && scaleRef.current <= 1.05 && !isInteractiveFocused)
      ) {
        if (e.key === " ") e.preventDefault();
        const now = Date.now();
        const isRapid = e.repeat || now - lastNavTimeRef.current < 220;
        lastNavTimeRef.current = now;
        setIsInstantNav(isRapid);
        triggerHaptic("snap");
        onNext?.();
      } else if (e.key === "ArrowLeft") {
        const now = Date.now();
        const isRapid = e.repeat || now - lastNavTimeRef.current < 220;
        lastNavTimeRef.current = now;
        setIsInstantNav(isRapid);
        triggerHaptic("snap");
        onPrev?.();
      } else if (!e.repeat && (e.key === "z" || e.key === "Z")) {
        toggleZoom();
      } else if (!e.repeat && (e.key === "i" || e.key === "I")) {
        triggerHaptic("light");
        setShowInfo((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isActive, onNext, onPrev, toggleZoom]);

  // Mobile / Touchscreen Pinch & Pan Handlers + Interactive Swipe-Down Dismiss
  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement | null;
    // Isolate touches inside the Mobile Bottom Sheet, Desktop Rail, or Dial Scrubber
    if (
      target?.closest('[data-loupe-sheet="true"]') ||
      target?.closest('[data-loupe-rail="true"]') ||
      target?.closest('[data-loupe-scrubber="true"]')
    ) {
      touchStateRef.current = null;
      return;
    }

    if (e.touches.length === 2) {
      gestureDirectionRef.current = "none";
      dismissYRef.current = 0;
      setDismissY(0);
      setIsDismissDragging(false);
      setIsDismissSnapping(false);

      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      touchStateRef.current = {
        initialDist: dist,
        initialScale: scaleRef.current,
        startX: (e.touches[0].clientX + e.touches[1].clientX) / 2,
        startY: (e.touches[0].clientY + e.touches[1].clientY) / 2,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
        startTime: Date.now(),
      };
      setIsTransforming(true);
    } else if (e.touches.length === 1) {
      gestureDirectionRef.current = "none";
      dismissYRef.current = 0;
      setDismissY(0);
      setIsDismissDragging(false);
      setIsDismissSnapping(false);

      touchStateRef.current = {
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
        startTime: Date.now(),
      };
    }
  };

  // Non-passive touchmove listener avoids Chromium passive-listener intervention warnings
  // and ensures pinch-zoom, zoomed pan, and swipe-to-dismiss reliably prevent native scrolling
  useEffect(() => {
    const surface = modalSurfaceRef.current;
    if (!surface) return;

    const handleNativeTouchMove = (e: TouchEvent) => {
      if (!touchStateRef.current) return;

      if (e.touches.length === 2 && touchStateRef.current.initialDist) {
        if (e.cancelable) e.preventDefault();
        const currentDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const factor = currentDist / touchStateRef.current.initialDist;
        const nextScale = Math.min(
          Math.max(1, (touchStateRef.current.initialScale || 1) * factor),
          MAX_PINCH_SCALE
        );

        if (nextScale <= 1.02) {
          scaleRef.current = 1;
          panRef.current = { x: 0, y: 0 };
          setTransform({ scale: 1, x: 0, y: 0 });
        } else {
          scaleRef.current = nextScale;
          const clamped = clampPan(panRef.current.x, panRef.current.y, nextScale);
          panRef.current = clamped;
          setTransform({ scale: nextScale, x: clamped.x, y: clamped.y });
        }
        setIsTransforming(true);
      } else if (e.touches.length === 1 && scaleRef.current > 1.02) {
        if (e.cancelable) e.preventDefault();
        const dx = e.touches[0].clientX - touchStateRef.current.startX;
        const dy = e.touches[0].clientY - touchStateRef.current.startY;
        const clamped = clampPan(
          touchStateRef.current.startPanX + dx,
          touchStateRef.current.startPanY + dy,
          scaleRef.current
        );

        panRef.current = clamped;
        setTransform((prev) => ({ ...prev, x: clamped.x, y: clamped.y }));
        setIsTransforming(true);
      } else if (e.touches.length === 1 && scaleRef.current <= 1.02) {
        const deltaX = e.touches[0].clientX - touchStateRef.current.startX;
        const deltaY = e.touches[0].clientY - touchStateRef.current.startY;

        if (gestureDirectionRef.current === "none") {
          if (Math.abs(deltaX) > 10 || Math.abs(deltaY) > 10) {
            if (Math.abs(deltaX) >= Math.abs(deltaY)) {
              gestureDirectionRef.current = "horizontal";
            } else if (deltaY > 0) {
              gestureDirectionRef.current = "vertical";
            }
          }
        }

        if (gestureDirectionRef.current === "vertical") {
          if (e.cancelable) e.preventDefault();

          // Rubber-band damping curve:
          // Free tracking up to 200px, then smooth resistance factor of 0.45; upward drag resisted heavily
          let dampedY = 0;
          if (deltaY > 0) {
            dampedY = deltaY > 200 ? 200 + (deltaY - 200) * 0.45 : deltaY;
          } else {
            dampedY = deltaY * 0.2;
          }

          dismissYRef.current = dampedY;
          setDismissY(dampedY);
          setIsDismissDragging(true);
        }
      }
    };

    surface.addEventListener("touchmove", handleNativeTouchMove, { passive: false });
    return () => {
      surface.removeEventListener("touchmove", handleNativeTouchMove);
    };
  }, [clampPan]);

  const handleTouchEnd = (e: React.TouchEvent) => {
    setIsTransforming(false);
    if (!touchStateRef.current) return;

    // Ignore horizontal swipe / vertical dismiss when lifting fingers after a 2-finger pinch
    if (touchStateRef.current.initialDist !== undefined) {
      if (e.touches.length === 1 && scaleRef.current > 1.05) {
        touchStateRef.current = {
          startX: e.touches[0].clientX,
          startY: e.touches[0].clientY,
          startPanX: panRef.current.x,
          startPanY: panRef.current.y,
          startTime: Date.now(),
        };
        return;
      }
      if (scaleRef.current <= 1.05) {
        scaleRef.current = 1;
        panRef.current = { x: 0, y: 0 };
        setTransform({ scale: 1, x: 0, y: 0 });
      }
      gestureDirectionRef.current = "none";
      if (e.touches.length === 0) {
        touchStateRef.current = null;
      }
      return;
    }

    if (scaleRef.current <= 1.05) {
      scaleRef.current = 1;
      panRef.current = { x: 0, y: 0 };
      setTransform({ scale: 1, x: 0, y: 0 });

      // Check vertical swipe-down dismiss
      if (gestureDirectionRef.current === "vertical") {
        const elapsed = Math.max(1, Date.now() - touchStateRef.current.startTime);
        const currentDismissY = dismissYRef.current;
        const velocity = currentDismissY / elapsed; // px/ms

        // Threshold trigger: displacement > 110px OR flick velocity > 0.55px/ms with min 35px drag
        if (currentDismissY > 110 || (velocity > 0.55 && currentDismissY > 35)) {
          triggerHaptic("light");
          onClose();
        } else {
          // Spring snap-back to 0 with cubic-bezier(0.175, 0.885, 0.32, 1.275)
          setIsDismissSnapping(true);
          setIsDismissDragging(false);
          setDismissY(0);
          dismissYRef.current = 0;
        }
        gestureDirectionRef.current = "none";
        touchStateRef.current = null;
        return;
      }

      // Swipe navigation when at 1x (horizontal)
      if (e.changedTouches.length > 0) {
        const deltaX = e.changedTouches[0].clientX - touchStateRef.current.startX;
        const deltaY = e.changedTouches[0].clientY - touchStateRef.current.startY;

        if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
          setIsInstantNav(false);
          if (deltaX < 0) {
            triggerHaptic("snap");
            onNext?.();
          } else {
            triggerHaptic("snap");
            onPrev?.();
          }
        }
      }
    }

    setIsDismissDragging(false);
    setDismissY(0);
    dismissYRef.current = 0;
    gestureDirectionRef.current = "none";
    touchStateRef.current = null;
  };

  // Dial Scrubber helper: map pointer clientX -> tick index
  const getTickIndexFromClientX = useCallback(
    (clientX: number): number => {
      const track = scrubberTrackRef.current;
      if (!track || activeList.length <= 1) return 0;
      const rect = track.getBoundingClientRect();
      if (rect.width <= 0) return 0;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      return Math.round(ratio * (activeList.length - 1));
    },
    [activeList.length]
  );

  const selectTickPhoto = useCallback(
    (idx: number, instant: boolean) => {
      if (!onSelectPhoto || idx < 0 || idx >= activeList.length) return;
      const target = activeList[idx];
      if (!target || target.id === photo.id) return;
      setIsInstantNav(instant);
      triggerHaptic("snap");
      onSelectPhoto(target);
    },
    [onSelectPhoto, activeList, photo.id]
  );

  const handleScrubberPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!onSelectPhoto || e.button !== 0) return;
    isScrubbingRef.current = true;
    setIsScrubbing(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer id
    }
    const idx = getTickIndexFromClientX(e.clientX);
    lastScrubbedIdxRef.current = idx;
    if (e.pointerType === "mouse") {
      setHoveredTickIdx(idx);
    }
    selectTickPhoto(idx, false);
  };

  const handleScrubberPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const idx = getTickIndexFromClientX(e.clientX);

    // Desktop fine-pointer proximity wake (strictly gated behind hover: hover & pointer: fine)
    if (
      e.pointerType === "mouse" &&
      typeof window !== "undefined" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      setHoveredTickIdx(idx);
    }

    if (isScrubbingRef.current && onSelectPhoto) {
      if (idx !== lastScrubbedIdxRef.current) {
        lastScrubbedIdxRef.current = idx;
        selectTickPhoto(idx, true);
      }
    }
  };

  const handleScrubberPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    isScrubbingRef.current = false;
    setIsScrubbing(false);
    lastScrubbedIdxRef.current = -1;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore synthetic events
    }
  };

  // Mobile Bottom Sheet Grabber touch drag-to-dismiss
  const handleSheetHandleTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (e.touches.length !== 1) return;
    sheetDragStartRef.current = { y: e.touches[0].clientY, time: Date.now() };
    sheetDragYRef.current = 0;
    setIsSheetDragging(true);
  };

  const handleSheetHandleTouchMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (!sheetDragStartRef.current || e.touches.length !== 1) return;
    const delta = e.touches[0].clientY - sheetDragStartRef.current.y;
    const clamped = delta > 0 ? delta : delta * 0.18;
    sheetDragYRef.current = clamped;
    setSheetDragY(clamped);
  };

  const handleSheetHandleTouchEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (!sheetDragStartRef.current) return;
    const elapsed = Math.max(1, Date.now() - sheetDragStartRef.current.time);
    const dy = sheetDragYRef.current;
    const velocity = dy / elapsed;

    sheetDragStartRef.current = null;
    sheetDragYRef.current = 0;
    setIsSheetDragging(false);
    setSheetDragY(0);

    if (dy > 75 || (velocity > 0.45 && dy > 28)) {
      triggerHaptic("light");
      setShowInfo(false);
    }
  };

  // Localized copy & paired TH/EN titles
  const primaryTitle = lang === "th" && photo.titleTh ? photo.titleTh : photo.title;
  const secondaryTitle =
    lang === "th"
      ? photo.titleTh && photo.title && photo.title !== photo.titleTh
        ? photo.title
        : null
      : photo.titleTh && photo.titleTh !== photo.title
      ? photo.titleTh
      : null;

  const displaySeries = lang === "th" && photo.seriesTh ? photo.seriesTh : photo.series;
  const displayLocation =
    lang === "th" && photo.specs.locationTh ? photo.specs.locationTh : photo.specs.location;
  const displayDate = photo.specs.shootDate || getPhotoDateString(photo, lang);
  const orientationLabel = getOrientationLabel(photo.orientation, lang);
  const focalLengthDisplay = getFocalLengthDisplay(photo);
  const apertureNumber = getApertureNumber(photo.specs.aperture);
  const isoValue = getIsoValue(photo.specs.iso);

  const hoveredPhoto =
    hoveredTickIdx !== null && activeList[hoveredTickIdx] ? activeList[hoveredTickIdx] : null;
  const hoveredTitle = hoveredPhoto
    ? lang === "th" && hoveredPhoto.titleTh
      ? hoveredPhoto.titleTh
      : hoveredPhoto.title
    : "";

  // Dynamic backdrop opacity dimming tied to pull distance (bounded [0.2, 1.0])
  const backdropOpacity = isDismissDragging
    ? Math.max(0.2, 1 - Math.max(0, dismissY) / 380)
    : 1;
  const dismissScale = isDismissDragging
    ? 1 - Math.min(Math.max(0, dismissY) / 1500, 0.12)
    : 1;

  // Frame detail metadata rows shared across Desktop Split Rail & Mobile Bottom Sheet
  const frameDetailRows = [
    {
      key: "series",
      label: lang === "th" ? "ชุดภาพ" : "Series",
      value: displaySeries,
      mono: false,
    },
    {
      key: "location",
      label: lang === "th" ? "สถานที่" : "Location",
      value: displayLocation,
      mono: false,
    },
    {
      key: "date",
      label: lang === "th" ? "วันที่บันทึก" : "Date",
      value: displayDate,
      mono: true,
    },
    ...(photo.category
      ? [
          {
            key: "category",
            label: lang === "th" ? "หมวดหมู่" : "Category",
            value: photo.category,
            mono: false,
          },
        ]
      : []),
    {
      key: "orientation",
      label: lang === "th" ? "สัดส่วนภาพ" : "Orientation",
      value: orientationLabel,
      mono: false,
    },
  ];

  const isCopied = copyStatus === "copied";
  const canJumpTicks = Boolean(onSelectPhoto);

  return (
    <div
      ref={modalSurfaceRef}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget && e.button === 0) {
          stagePointerDownRef.current = { x: e.clientX, y: e.clientY };
        } else if (e.target === e.currentTarget) {
          stagePointerDownRef.current = null;
        }
      }}
      onClick={(e) => {
        const start = stagePointerDownRef.current;
        stagePointerDownRef.current = null;
        const dist = start ? Math.hypot(e.clientX - start.x, e.clientY - start.y) : Infinity;
        if (e.target === e.currentTarget && scaleRef.current <= 1.05 && start !== null && dist <= 4) {
          onClose();
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        touchAction: "none",
        backgroundColor: `rgba(13, 13, 12, ${0.985 * backdropOpacity})`,
        overscrollBehavior: "contain",
        pointerEvents: isActive ? "auto" : "none",
      }}
      className="relative w-full h-full flex flex-col select-none overflow-hidden touch-none overscroll-contain text-[#F2F2EE]"
    >
      {/* Screen-reader live announcement for Copy Link confirmation */}
      <span className="sr-only" aria-live="polite" role="status">
        {isCopied
          ? lang === "th"
            ? "คัดลอกลิงก์ภาพแล้ว"
            : "Photo link copied to clipboard"
          : ""}
      </span>

      {/* Whisper-Quiet Top Darkroom Bar (<6% height, monochrome chrome) */}
      <header
        onClick={(e) => e.stopPropagation()}
        style={{ paddingTop: "max(0px, env(safe-area-inset-top))" }}
        className="w-full shrink-0 z-30 bg-[#0D0D0C] border-b border-white/[0.08]"
      >
        <div className="h-12 px-3 sm:px-5 flex items-center justify-between gap-3">
          {/* Left: Quiet Series Context + Zoom Readout */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="text-[13px] font-medium text-[#F2F2EE] tracking-[-0.01em] leading-[1.45] truncate">
              {displaySeries}
            </span>
            {displayLocation && (
              <>
                <span className="hidden md:inline text-white/25 text-xs shrink-0" aria-hidden="true">
                  ·
                </span>
                <span className="hidden md:inline text-[12px] text-[#8E8D88] leading-[1.45] truncate">
                  {displayLocation}
                </span>
              </>
            )}
            {isZoomed && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  resetZoom();
                }}
                className="ml-1 px-2 py-0.5 rounded-full bg-[#222220] border border-white/15 font-mono text-[11px] tabular-nums text-[#E59838] shrink-0 cursor-pointer active:scale-[0.97] transition-transform"
                title={lang === "th" ? "คลิกเพื่อคืนขนาดปกติ" : "Click to reset zoom"}
              >
                {transform.scale.toFixed(1)}×
              </button>
            )}
          </div>

          {/* Right: Monochrome Controls — Info (I) · Zoom (Z) · Close (Esc) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic("light");
                setShowInfo((prev) => !prev);
              }}
              type="button"
              aria-pressed={showInfo}
              aria-expanded={showInfo}
              aria-controls="loupe-inspection-rail loupe-mobile-sheet"
              className={`h-9 min-w-[36px] px-2.5 sm:px-3 rounded-full border transition-[color,background-color,border-color,transform] duration-150 cursor-pointer flex items-center justify-center gap-1.5 text-[12px] font-medium active:scale-[0.97] ${
                showInfo
                  ? "bg-[#F2F2EE] text-[#0D0D0C] border-[#F2F2EE]"
                  : "bg-[#161615] text-[#F2F2EE]/80 border-white/12 loupe-btn-hover"
              }`}
              title={
                lang === "th"
                  ? showInfo
                    ? "ซ่อนข้อมูลภาพ (I)"
                    : "แสดงข้อมูลภาพ (I)"
                  : showInfo
                  ? "Hide photo info (I)"
                  : "Show photo info (I)"
              }
              aria-label={lang === "th" ? "สลับแผงรายละเอียดภาพ" : "Toggle frame details"}
            >
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline leading-none">
                {lang === "th" ? "ข้อมูล" : "Info"}
              </span>
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleZoom();
              }}
              type="button"
              aria-pressed={isZoomed}
              className={`w-9 h-9 rounded-full border transition-[color,background-color,border-color,transform] duration-150 cursor-pointer flex items-center justify-center active:scale-[0.97] ${
                isZoomed
                  ? "bg-[#F2F2EE] text-[#0D0D0C] border-[#F2F2EE]"
                  : "bg-[#161615] text-[#F2F2EE]/80 border-white/12 loupe-btn-hover"
              }`}
              title={
                lang === "th"
                  ? isZoomed
                    ? "คืนค่าขนาดปกติ (Z)"
                    : "ขยายดูภาพ (Z)"
                  : isZoomed
                  ? "Reset zoom (Z)"
                  : "Zoom inspection (Z)"
              }
              aria-label={lang === "th" ? "สลับการขยายภาพ" : "Toggle zoom inspection"}
            >
              <span className="loupe-icon-swap" data-state={isZoomed ? "b" : "a"}>
                <span className="loupe-icon" data-icon="a" aria-hidden={isZoomed}>
                  <ZoomIn className="w-4 h-4" />
                </span>
                <span className="loupe-icon" data-icon="b" aria-hidden={!isZoomed}>
                  <ZoomOut className="w-4 h-4" />
                </span>
              </span>
            </button>

            <button
              ref={closeBtnRef}
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic("light");
                onClose();
              }}
              type="button"
              className="w-9 h-9 rounded-full bg-[#222220] text-[#F2F2EE] border border-white/15 loupe-close-hover transition-[color,background-color,border-color,transform] duration-150 cursor-pointer flex items-center justify-center shrink-0 active:scale-[0.97]"
              title={lang === "th" ? "ปิด (Esc)" : "Close (Esc)"}
              aria-label={lang === "th" ? "ปิดหน้าต่างดูภาพ" : "Close photo view"}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Center Workspace: Left Unframed Photograph Stage + Desktop 70/30 Split Inspection Rail */}
      <div className="flex-1 min-h-0 w-full flex relative overflow-hidden">
        {/* Left Photographic Stage (>85% viewport focus when rail closed; centers smoothly when rail opens) */}
        <div
          id="modal-image-stage"
          ref={stageRef}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget && e.button === 0) {
              stagePointerDownRef.current = { x: e.clientX, y: e.clientY };
            } else {
              stagePointerDownRef.current = null;
            }
          }}
          onClick={(e) => {
            const start = stagePointerDownRef.current;
            stagePointerDownRef.current = null;
            const dist = start ? Math.hypot(e.clientX - start.x, e.clientY - start.y) : Infinity;
            if (e.target === e.currentTarget && scaleRef.current <= 1.05 && start !== null && dist <= 4) {
              e.stopPropagation();
              triggerHaptic("light");
              onClose();
            }
          }}
          style={{ touchAction: "none" }}
          className="flex-1 min-w-0 min-h-0 h-full relative flex items-center justify-center px-2 py-2 sm:px-14 sm:py-3 lg:px-16 lg:py-4 overflow-hidden select-none cursor-default touch-none"
        >
          {/* Prev / Next Navigation Chevrons — anchored inside the Left Stage so Next never overlaps Desktop Rail */}
          {onPrev && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsInstantNav(false);
                triggerHaptic("snap");
                onPrev();
              }}
              type="button"
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-30 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#0D0D0C]/75 text-[#F2F2EE] border border-white/15 loupe-nav-hover flex items-center justify-center transition-[color,background-color,border-color,transform] duration-150 cursor-pointer active:scale-[0.97]"
              title={lang === "th" ? "ภาพก่อนหน้า (←)" : "Previous photo (←)"}
              aria-label={lang === "th" ? "ภาพก่อนหน้า" : "Previous photo"}
            >
              <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}

          {onNext && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsInstantNav(false);
                triggerHaptic("snap");
                onNext();
              }}
              type="button"
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-30 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#0D0D0C]/75 text-[#F2F2EE] border border-white/15 loupe-nav-hover flex items-center justify-center transition-[color,background-color,border-color,transform] duration-150 cursor-pointer active:scale-[0.97]"
              title={lang === "th" ? "ภาพถัดไป (→)" : "Next photo (→)"}
              aria-label={lang === "th" ? "ภาพถัดไป" : "Next photo"}
            >
              <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}

          {/* Raw Unframed Photograph Plate (0px sharp corners, .plate-edge-dark, zero glass over image) */}
          <div
            key={photo.id}
            className={`relative max-w-full max-h-full flex items-center justify-center select-none ${
              isInstantNav ? "" : "loupe-plate-fade"
            }`}
          >
            <div
              ref={imageContainerRef}
              style={{
                transform: `translate3d(${transform.x}px, ${transform.y + dismissY}px, 0) scale(${
                  transform.scale * dismissScale
                })`,
                transformOrigin: "center center",
                transition:
                  isTransforming || isDismissDragging
                    ? "none"
                    : isDismissSnapping
                    ? "transform 0.34s cubic-bezier(0.175, 0.885, 0.32, 1.275), opacity 0.25s cubic-bezier(0.22, 1, 0.36, 1)"
                    : "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
                willChange: isTransforming || isDismissDragging || isZoomed ? "transform" : undefined,
                outline: "1px solid oklch(1 0 0 / 0.1)",
                outlineOffset: "-1px",
                viewTransitionName: isTransitioning ? "active-plate" : undefined,
              }}
              className="relative inline-flex items-center justify-center max-w-full max-h-full rounded-none plate-edge-dark"
            >
              <Image
                src={photo.src}
                alt={photo.alt}
                width={photo.width || 2400}
                height={photo.height || 1600}
                preload
                loading="eager"
                fetchPriority="high"
                unoptimized
                draggable={false}
                data-protected="true"
                className="block max-h-[calc(100dvh-124px)] sm:max-h-[calc(100dvh-136px)] max-w-full w-auto h-auto object-contain rounded-none select-none pointer-events-none"
              />

              {/* Silent Anti-Theft Protection Shield with Click / Double-Click Zoom & Drag-to-Pan */}
              <div
                className="photo-shield rounded-none"
                style={{
                  cursor: isZoomed ? (isDragging ? "grabbing" : "grab") : "zoom-in",
                }}
                onPointerDown={(e) => {
                  shieldPointerDownRef.current = e.isPrimary
                    ? { x: e.clientX, y: e.clientY }
                    : null;
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  const start = shieldPointerDownRef.current;
                  shieldPointerDownRef.current = null;
                  const dist = start
                    ? Math.hypot(e.clientX - start.x, e.clientY - start.y)
                    : e.detail === 0
                    ? 0
                    : Infinity;
                  if (dist <= 4) {
                    // Debounce second click of a fast double-click so double-click/tap reliably holds zoom state
                    const now = Date.now();
                    if (e.detail >= 2 && now - lastZoomToggleRef.current.time < 340) {
                      return;
                    }
                    zoomToPoint(e.clientX, e.clientY);
                  }
                }}
                onContextMenu={(e) => e.preventDefault()}
                onDragStart={(e) => e.preventDefault()}
                onMouseDown={handleMouseDown}
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {/* Feature 1: inspora 70/30 Split Inspection Rail (Desktop >= lg, #161615, 400ms open / 350ms close) */}
        <aside
          id="loupe-inspection-rail"
          data-loupe-rail="true"
          data-open={showInfo ? "true" : "false"}
          aria-label={lang === "th" ? "รายละเอียดภาพ" : "Photograph details"}
          aria-hidden={!showInfo}
          onClick={(e) => e.stopPropagation()}
          className="hidden lg:block shrink-0 h-full overflow-hidden bg-[#161615] border-white/10 loupe-split-rail"
        >
          <div
            style={{ touchAction: "pan-y" }}
            className="w-[360px] xl:w-[376px] h-full flex flex-col overflow-y-auto overscroll-contain loupe-split-rail-inner"
          >
            {/* Rail Header */}
            <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between shrink-0">
              <span className="font-mono text-[11px] tracking-[0.08em] text-[#8E8D88] tabular-nums">
                {lang === "th" ? "เฟรม" : "Frame"} {paddedIndex} / {paddedTotal}
              </span>
              <button
                type="button"
                tabIndex={showInfo ? 0 : -1}
                onClick={() => {
                  triggerHaptic("light");
                  setShowInfo(false);
                }}
                className="w-7 h-7 rounded-full text-[#8E8D88] loupe-btn-hover flex items-center justify-center cursor-pointer transition-colors active:scale-[0.97]"
                aria-label={lang === "th" ? "ปิดแผงรายละเอียดภาพ" : "Close inspection panel"}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Primary Monograph Identity: Title (TH + EN) & Subtitle */}
            <div className="px-6 py-5 border-b border-white/[0.08]">
              <h2 className="text-[19px] font-medium text-[#F2F2EE] leading-[1.4] tracking-[-0.015em]">
                {primaryTitle}
              </h2>
              {secondaryTitle && (
                <p className="text-[13.5px] text-[#8E8D88] leading-[1.45] mt-1">
                  {secondaryTitle}
                </p>
              )}
              {photo.subtitle && (
                <p className="text-[13px] text-[#F2F2EE]/72 leading-[1.55] mt-3">
                  {photo.subtitle}
                </p>
              )}
            </div>

            {/* Frame Notes: Series, Location, Date (YYYY-MM), Category, Orientation */}
            <div className="px-6 py-5 border-b border-white/[0.08]">
              <h3 className="text-[11px] font-mono tracking-[0.08em] text-[#8E8D88] mb-3">
                {lang === "th" ? "รายละเอียดภาพ" : "Frame Notes"}
              </h3>
              <dl className="divide-y divide-white/[0.07]">
                {frameDetailRows.map((row) => (
                  <div
                    key={row.key}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-baseline justify-between gap-4"
                  >
                    <dt className="text-[12px] text-[#8E8D88] shrink-0 leading-[1.45]">
                      {row.label}
                    </dt>
                    <dd
                      className={`text-right min-w-0 break-words leading-[1.45] text-[#F2F2EE] ${
                        row.mono
                          ? "font-mono text-[12px] tabular-nums"
                          : "text-[12.5px]"
                      }`}
                    >
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>

              {/* Quiet Secondary Exposure Note */}
              <div className="mt-4 pt-4 border-t border-white/[0.07] flex items-baseline justify-between gap-4">
                <span className="text-[12px] text-[#8E8D88] shrink-0 leading-[1.45]">
                  {lang === "th" ? "แสงและสปีด" : "Exposure"}
                </span>
                <span className="font-mono text-[12px] tabular-nums text-[#8E8D88] text-right leading-[1.45]">
                  <span className="text-[#E59838]">
                    <span className="font-serif italic font-semibold mr-0.5">ƒ</span>/{apertureNumber}
                  </span>
                  <span className="text-white/25 mx-1.5" aria-hidden="true">·</span>
                  <span>{photo.specs.shutter}</span>
                  <span className="text-white/25 mx-1.5" aria-hidden="true">·</span>
                  <span>ISO {isoValue}</span>
                  {focalLengthDisplay && (
                    <>
                      <span className="text-white/25 mx-1.5" aria-hidden="true">·</span>
                      <span>{focalLengthDisplay}</span>
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* Actions & Keyboard Shortcuts Footer */}
            <div className="px-6 py-5 mt-auto space-y-4">
              <button
                type="button"
                tabIndex={showInfo ? 0 : -1}
                data-loupe-copy-link="true"
                onClick={handleCopyLink}
                className={`w-full h-10 px-4 rounded-lg border text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.98] ${
                  isCopied
                    ? "bg-[#222220] border-[#E59838]/45 text-[#E59838]"
                    : "bg-[#222220] border-white/12 text-[#F2F2EE] loupe-copy-hover"
                }`}
              >
                {isCopied ? (
                  <AnimatedCheckIcon key={copySeq} className="w-4 h-4 shrink-0" />
                ) : (
                  <Link2 className="w-4 h-4 shrink-0 text-[#8E8D88]" />
                )}
                <span className="leading-[1.4]">
                  {isCopied
                    ? lang === "th"
                      ? "คัดลอกลิงก์แล้ว"
                      : "Link copied"
                    : lang === "th"
                    ? "คัดลอกลิงก์ภาพ"
                    : "Copy link"}
                </span>
              </button>

              <div className="flex items-center justify-between font-mono text-[10.5px] text-[#8E8D88]/80 pt-1">
                <span>←/→ {lang === "th" ? "เลื่อน" : "Step"}</span>
                <span>Z {lang === "th" ? "ขยาย" : "Zoom"}</span>
                <span>I {lang === "th" ? "ข้อมูล" : "Info"}</span>
                <span>Esc {lang === "th" ? "ปิด" : "Close"}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Feature 3: Quiet Bottom Darkroom Dock — Caption · Dial Tick Scrubber · Frame Counter */}
      <footer
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: "max(10px, env(safe-area-inset-bottom))" }}
        className="w-full shrink-0 z-30 bg-[#0D0D0C] border-t border-white/[0.08] px-3 sm:px-5 pt-2"
      >
        <div className="w-full flex items-center justify-between gap-3 sm:gap-5 min-h-[38px]">
          {/* Desktop 1-Line Caption (Title · Location) */}
          <div className="hidden lg:flex items-center min-w-0 flex-1 overflow-hidden">
            <p className="text-[13px] leading-[1.45] truncate min-w-0">
              <span className="text-[#F2F2EE] font-medium">{primaryTitle}</span>
              {displayLocation && (
                <>
                  <span className="text-white/25 mx-2" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#8E8D88]">{displayLocation}</span>
                </>
              )}
            </p>
          </div>

          {/* Dial Tick Scrubber (strictly transform: scaleY() only) */}
          <div
            data-loupe-scrubber="true"
            className="relative flex-1 lg:flex-none lg:w-[400px] xl:w-[440px] flex items-center justify-center min-w-0"
          >
            {/* Floating Desktop Hover Preview Readout (only under fine pointer hover) */}
            {hoveredPhoto && hoveredTickIdx !== null && (
              <div
                aria-hidden="true"
                style={{
                  left: `${
                    activeList.length > 1
                      ? (hoveredTickIdx / (activeList.length - 1)) * 100
                      : 50
                  }%`,
                }}
                className="hidden lg:flex pointer-events-none absolute -top-9 -translate-x-1/2 items-center gap-1.5 px-2.5 py-1 rounded bg-[#161615] border border-white/12 text-[11px] whitespace-nowrap shadow-md"
              >
                <span className="font-mono tabular-nums text-[#E59838]">
                  {String(hoveredTickIdx + 1).padStart(2, "0")}
                </span>
                <span className="text-white/25">·</span>
                <span className="text-[#F2F2EE] max-w-[180px] truncate leading-[1.4]">
                  {hoveredTitle}
                </span>
              </div>
            )}

            <div
              ref={scrubberTrackRef}
              role={canJumpTicks ? "group" : "progressbar"}
              aria-label={lang === "th" ? "แถบเลือกเฟรมภาพ" : "Frame dial scrubber"}
              aria-valuemin={!canJumpTicks ? 1 : undefined}
              aria-valuemax={!canJumpTicks ? computedTotal : undefined}
              aria-valuenow={!canJumpTicks ? computedIndex : undefined}
              onPointerDown={handleScrubberPointerDown}
              onPointerMove={handleScrubberPointerMove}
              onPointerUp={handleScrubberPointerUp}
              onPointerCancel={handleScrubberPointerUp}
              onPointerLeave={() => {
                setHoveredTickIdx(null);
                if (isScrubbingRef.current) {
                  isScrubbingRef.current = false;
                  setIsScrubbing(false);
                }
              }}
              onTouchStart={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
              className={`w-full h-9 flex items-end justify-between select-none touch-none ${
                canJumpTicks ? (isScrubbing ? "cursor-grabbing" : "cursor-ew-resize") : "cursor-default"
              }`}
            >
              {activeList.map((item, idx) => {
                const isCurrent = idx === activeIdx;
                const isMajor = idx % 5 === 0;
                const dist = hoveredTickIdx !== null ? Math.abs(idx - hoveredTickIdx) : Infinity;

                let scaleY = isMajor ? 0.56 : 0.34;
                if (isCurrent) {
                  scaleY = 1;
                } else if (dist === 0) {
                  scaleY = 0.94;
                } else if (dist === 1) {
                  scaleY = 0.76;
                } else if (dist === 2) {
                  scaleY = 0.58;
                } else if (dist === 3) {
                  scaleY = Math.max(scaleY, 0.45);
                }

                const tickColor = isCurrent
                  ? "#E59838"
                  : dist === 0
                  ? "#F2F2EE"
                  : dist === 1
                  ? "rgba(242, 242, 238, 0.65)"
                  : isMajor
                  ? "rgba(242, 242, 238, 0.42)"
                  : "rgba(242, 242, 238, 0.22)";

                const itemTitle = lang === "th" && item.titleTh ? item.titleTh : item.title;

                if (canJumpTicks) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-scrubber-tick={idx}
                      data-photo-id={item.id}
                      aria-current={isCurrent ? "true" : undefined}
                      aria-label={`${String(idx + 1).padStart(2, "0")}/${paddedTotal}: ${itemTitle}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        selectTickPhoto(idx, false);
                      }}
                      className="flex-1 h-full flex items-end justify-center pb-1.5 bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-1 focus-visible:outline-[#E59838]"
                    >
                      <span
                        className="loupe-tick-bar"
                        style={{
                          transform: `scaleY(${scaleY})`,
                          backgroundColor: tickColor,
                        }}
                      />
                    </button>
                  );
                }

                return (
                  <span
                    key={item.id}
                    data-scrubber-tick={idx}
                    data-photo-id={item.id}
                    aria-hidden="true"
                    className="flex-1 h-full flex items-end justify-center pb-1.5"
                  >
                    <span
                      className="loupe-tick-bar"
                      style={{
                        transform: `scaleY(${scaleY})`,
                        backgroundColor: tickColor,
                      }}
                    />
                  </span>
                );
              })}
            </div>
          </div>

          {/* Crisp Tabular Frame Counter (04 / 54) with t-number-roll (0ms on rapid key repeat) */}
          <div className="shrink-0 lg:flex-1 flex items-center justify-end">
            <span
              data-loupe-counter="true"
              className="inline-flex items-baseline font-mono text-[12px] tracking-[0.04em] tabular-nums text-[#F2F2EE]"
              style={
                {
                  "--loupe-num-dir": counterAnim.dir,
                  "--subtle-dir": counterAnim.dir,
                } as CSSProperties
              }
              aria-label={`${computedIndex} / ${computedTotal}`}
            >
              {[...counterAnim.currStr].map((ch, di) => {
                const changed =
                  !counterAnim.instant &&
                  counterAnim.seq > 0 &&
                  counterAnim.prevStr.length === counterAnim.currStr.length &&
                  counterAnim.prevStr[di] !== ch;

                if (!changed) {
                  return <span key={`s-${di}`}>{ch}</span>;
                }

                return (
                  <span key={`${counterAnim.seq}-${di}`} className="loupe-digit-slot">
                    <span className="loupe-digit-old" aria-hidden="true">
                      {counterAnim.prevStr[di]}
                    </span>
                    <span className="loupe-digit-new t-number-roll">{ch}</span>
                  </span>
                );
              })}
              <span className="text-[#8E8D88] mx-1.5">/</span>
              <span className="text-[#8E8D88]">{paddedTotal}</span>
            </span>
          </div>
        </div>
      </footer>

      {/* Feature 2: @robertvklinken Mobile Darkroom Bottom Sheet (< lg) */}
      <div
        className="lg:hidden fixed inset-0 z-40 pointer-events-none"
        aria-hidden={!showInfo}
      >
        {/* Dimmed Scrim */}
        <div
          data-open={showInfo ? "true" : "false"}
          onClick={(e) => {
            e.stopPropagation();
            triggerHaptic("light");
            setShowInfo(false);
          }}
          className="absolute inset-0 bg-black/60 loupe-sheet-scrim"
        />

        {/* Tactile Darkroom Bottom Sheet */}
        <section
          id="loupe-mobile-sheet"
          data-loupe-sheet="true"
          data-open={showInfo ? "true" : "false"}
          data-dragging={isSheetDragging ? "true" : "false"}
          aria-label={lang === "th" ? "รายละเอียดภาพ" : "Photograph details"}
          onClick={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          style={{
            paddingBottom: "max(16px, env(safe-area-inset-bottom))",
            transform: isSheetDragging
              ? `translate3d(0, ${Math.max(0, sheetDragY)}px, 0)`
              : undefined,
            overscrollBehavior: "contain",
          }}
          className="absolute inset-x-0 bottom-0 max-h-[82svh] bg-[#161615] border-t border-white/10 rounded-t-[20px] flex flex-col overflow-hidden overscroll-contain loupe-bottom-sheet"
        >
          {/* Top Grabber Handle & Compact Thumbnail + Title + Close Header */}
          <div
            onTouchStart={handleSheetHandleTouchStart}
            onTouchMove={handleSheetHandleTouchMove}
            onTouchEnd={handleSheetHandleTouchEnd}
            className="shrink-0 touch-none"
          >
            <div className="w-full pt-2.5 pb-2 flex justify-center">
              <div className="w-9 h-1 rounded-full bg-white/25" aria-hidden="true" />
            </div>

            <div className="px-4 pb-3.5 border-b border-white/[0.08] flex items-center gap-3">
              {/* Compact 0px-corner Thumbnail */}
              <div className="w-11 h-11 shrink-0 relative bg-[#0D0D0C] overflow-hidden rounded-none plate-edge-dark">
                <Image
                  src={photo.src}
                  alt=""
                  width={88}
                  height={88}
                  unoptimized
                  draggable={false}
                  data-protected="true"
                  className="w-full h-full object-cover rounded-none pointer-events-none select-none"
                />
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="text-[15px] font-medium text-[#F2F2EE] leading-[1.4] truncate">
                  {primaryTitle}
                </h2>
                <p className="text-[12px] text-[#8E8D88] leading-[1.4] truncate">
                  {secondaryTitle || displaySeries}
                </p>
              </div>

              <button
                type="button"
                tabIndex={showInfo ? 0 : -1}
                onClick={() => {
                  triggerHaptic("light");
                  setShowInfo(false);
                }}
                className="w-9 h-9 rounded-full bg-[#222220] text-[#F2F2EE]/85 border border-white/10 flex items-center justify-center shrink-0 cursor-pointer active:scale-[0.97]"
                aria-label={lang === "th" ? "ปิดแผงรายละเอียด" : "Close details sheet"}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3-Column Quick Actions: Zoom | Copy Link | Close */}
          <div className="grid grid-cols-3 gap-2 px-4 py-3.5 shrink-0">
            <button
              type="button"
              tabIndex={showInfo ? 0 : -1}
              onClick={() => {
                toggleZoom();
                setShowInfo(false);
              }}
              className={`min-h-[58px] px-2 py-2 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-[11.5px] font-medium cursor-pointer active:scale-[0.97] transition-transform ${
                isZoomed
                  ? "bg-[#222220] border-[#E59838]/45 text-[#E59838]"
                  : "bg-[#222220] border-white/[0.08] text-[#F2F2EE]"
              }`}
            >
              {isZoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
              <span className="leading-[1.3]">
                {lang === "th" ? (isZoomed ? "ขนาดปกติ" : "ขยายภาพ") : isZoomed ? "Reset" : "Zoom"}
              </span>
            </button>

            <button
              type="button"
              tabIndex={showInfo ? 0 : -1}
              data-loupe-copy-link="true"
              onClick={handleCopyLink}
              className={`min-h-[58px] px-2 py-2 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-[11.5px] font-medium cursor-pointer active:scale-[0.97] transition-transform ${
                isCopied
                  ? "bg-[#222220] border-[#E59838]/45 text-[#E59838]"
                  : "bg-[#222220] border-white/[0.08] text-[#F2F2EE]"
              }`}
            >
              {isCopied ? (
                <AnimatedCheckIcon key={`m-${copySeq}`} className="w-4 h-4" />
              ) : (
                <Link2 className="w-4 h-4" />
              )}
              <span className="leading-[1.3]">
                {isCopied
                  ? lang === "th"
                    ? "คัดลอกแล้ว"
                    : "Copied"
                  : lang === "th"
                  ? "คัดลอกลิงก์"
                  : "Copy Link"}
              </span>
            </button>

            <button
              type="button"
              tabIndex={showInfo ? 0 : -1}
              onClick={() => {
                triggerHaptic("light");
                setShowInfo(false);
                onClose();
              }}
              className="min-h-[58px] px-2 py-2 rounded-xl bg-[#222220] border border-white/[0.08] text-[#F2F2EE] flex flex-col items-center justify-center gap-1.5 text-[11.5px] font-medium cursor-pointer active:scale-[0.97] transition-transform"
            >
              <X className="w-4 h-4" />
              <span className="leading-[1.3]">{lang === "th" ? "ปิดภาพ" : "Close"}</span>
            </button>
          </div>

          {/* Scrollable Inset Frame Notes & Quiet Secondary Exposure */}
          <div
            style={{ touchAction: "pan-y" }}
            className="flex-1 overflow-y-auto overscroll-contain px-4 pb-2 space-y-3"
          >
            {photo.subtitle && (
              <p className="text-[12.5px] text-[#F2F2EE]/72 leading-[1.55] px-0.5">
                {photo.subtitle}
              </p>
            )}

            {/* Frame Notes Inset Group */}
            <div className="bg-[#222220]/70 rounded-xl border border-white/[0.07] px-3.5 py-2.5">
              <h3 className="text-[10.5px] font-mono tracking-[0.08em] text-[#8E8D88] pb-2 border-b border-white/[0.07]">
                {lang === "th" ? "รายละเอียดภาพ" : "Frame Notes"}
              </h3>
              <dl className="divide-y divide-white/[0.07] text-[12.5px]">
                {frameDetailRows.map((row) => (
                  <div key={row.key} className="py-2.5 last:pb-0.5 flex items-baseline justify-between gap-4">
                    <dt className="text-[#8E8D88] shrink-0 leading-[1.45]">{row.label}</dt>
                    <dd
                      className={`text-right min-w-0 break-words leading-[1.45] text-[#F2F2EE] ${
                        row.mono ? "font-mono text-[12px] tabular-nums" : ""
                      }`}
                    >
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Quiet Secondary Exposure Note */}
            <div className="bg-[#222220]/50 rounded-xl border border-white/[0.06] px-3.5 py-2.5 flex items-baseline justify-between gap-4 text-[12px]">
              <span className="text-[#8E8D88] shrink-0 leading-[1.45]">
                {lang === "th" ? "แสงและสปีด" : "Exposure"}
              </span>
              <span className="font-mono tabular-nums text-[#8E8D88] text-right leading-[1.45]">
                <span className="text-[#E59838]">
                  <span className="font-serif italic font-semibold mr-0.5">ƒ</span>/{apertureNumber}
                </span>
                <span className="text-white/25 mx-1.5" aria-hidden="true">·</span>
                <span>{photo.specs.shutter}</span>
                <span className="text-white/25 mx-1.5" aria-hidden="true">·</span>
                <span>ISO {isoValue}</span>
                {focalLengthDisplay && (
                  <>
                    <span className="text-white/25 mx-1.5" aria-hidden="true">·</span>
                    <span>{focalLengthDisplay}</span>
                  </>
                )}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function PhotoModal({
  photo,
  photos,
  onClose,
  onNext,
  onPrev,
  onSelectPhoto,
  currentIndex,
  totalCount,
  isTransitioning,
}: PhotoModalProps) {
  const { lang } = useLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pointerDownOutsideRef = useRef(false);
  const historyPushedRef = useRef(false);
  const isPoppingHistoryRef = useRef(false);
  const isClosingRef = useRef(false);
  const zoomControlRef = useRef<{ isZoomed: () => boolean; resetZoom: () => void }>({
    isZoomed: () => false,
    resetZoom: () => {},
  });

  // Retain photo content briefly during 150ms discrete <dialog> close exit so it never flashes blank
  const [retainedPhoto, setRetainedPhoto] = useState<PhotoItem | null>(photo);
  const [prevPropPhoto, setPrevPropPhoto] = useState<PhotoItem | null>(photo);
  if (photo !== prevPropPhoto) {
    setPrevPropPhoto(photo);
    if (photo !== null) {
      setRetainedPhoto(photo);
    }
  }

  useEffect(() => {
    if (photo !== null) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(
      () => {
        setRetainedPhoto(null);
      },
      prefersReduced ? 0 : 160
    );
    return () => window.clearTimeout(timer);
  }, [photo]);

  // Synchronize native <dialog> showModal()/close() & optional window.lenis compatibility
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const lenis =
      typeof window !== "undefined"
        ? (window as unknown as { lenis?: { stop: () => void; start: () => void } }).lenis
        : undefined;

    if (photo) {
      isClosingRef.current = false;
      if (!dialog.open) {
        dialog.showModal();
      }
      if (lenis && typeof lenis.stop === "function") {
        lenis.stop();
      }
      return () => {
        if (lenis && typeof lenis.start === "function") {
          lenis.start();
        }
      };
    } else if (dialog.open) {
      isClosingRef.current = true;
      dialog.close();
    }
  }, [photo]);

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
      if (pointerDownOutsideRef.current && isOutsideDialog(e)) {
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

  // Synchronize browser history state: pushState on open, replaceState on photo navigation
  useEffect(() => {
    if (photo) {
      if (!historyPushedRef.current) {
        isPoppingHistoryRef.current = false;
        window.history.pushState(
          { photoModalOpen: true, photoId: photo.id },
          "",
          window.location.href
        );
        historyPushedRef.current = true;
      } else {
        window.history.replaceState(
          { photoModalOpen: true, photoId: photo.id },
          "",
          window.location.href
        );
      }
    }
  }, [photo]);

  // Handle browser/device back button navigation (popstate)
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      if (historyPushedRef.current) {
        if (!e.state?.photoModalOpen) {
          isPoppingHistoryRef.current = true;
          historyPushedRef.current = false;
          onClose();
        }
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [onClose]);

  // Clean manual close: closes native dialog FIRST (for native focus return) and cleans up history
  const handleManualClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
    if (historyPushedRef.current && !isPoppingHistoryRef.current) {
      isPoppingHistoryRef.current = true;
      historyPushedRef.current = false;
      window.history.back();
    }
    onClose();
  }, [onClose]);

  // Cleanup history state when modal unmounts unexpectedly
  useEffect(() => {
    return () => {
      if (historyPushedRef.current && !isPoppingHistoryRef.current) {
        isPoppingHistoryRef.current = true;
        historyPushedRef.current = false;
        window.history.back();
      }
    };
  }, []);

  const activePhoto = photo ?? retainedPhoto;
  const displayTitle = activePhoto
    ? lang === "th" && activePhoto.titleTh
      ? activePhoto.titleTh
      : activePhoto.title
    : lang === "th"
    ? "ดูภาพถ่าย"
    : "Photo view";

  return (
    <dialog
      ref={dialogRef}
      id="photo-modal"
      closedby="any"
      aria-label={`${lang === "th" ? "ดูภาพถ่าย" : "Photo view"}: ${displayTitle}`}
      data-lenis-prevent="true"
      data-lenis-prevent-wheel="true"
      onCancel={(e) => {
        if (zoomControlRef.current.isZoomed() && e.cancelable) {
          e.preventDefault();
          triggerHaptic("light");
          zoomControlRef.current.resetZoom();
          return;
        }
        triggerHaptic("light");
      }}
      onClose={() => {
        if (!isClosingRef.current && photo) {
          handleManualClose();
        }
      }}
      className="photo-modal-dialog fixed inset-0 w-screen max-w-none h-[100dvh] max-h-none m-0 p-0 border-0 bg-transparent overflow-hidden overscroll-contain z-[60]"
    >
      <style>{LOUPE_STYLES}</style>
      {activePhoto && (
        <PhotoModalDialog
          key="photo-modal-shell"
          photo={activePhoto}
          photos={photos}
          isActive={Boolean(photo)}
          onClose={handleManualClose}
          onNext={onNext}
          onPrev={onPrev}
          onSelectPhoto={onSelectPhoto}
          currentIndex={currentIndex}
          totalCount={totalCount}
          isTransitioning={isTransitioning}
          zoomControlRef={zoomControlRef}
        />
      )}
    </dialog>
  );
}
