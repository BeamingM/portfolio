"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Download, Loader2, RefreshCw } from "lucide-react";
import { Instagram } from "@/components/SocialIcons";
import StoryCardPreview from "@/components/booth/StoryCardPreview";
import { renderBoomerangVideoBlob } from "@/utils/boothEngine";
import { shareOrDownloadStory } from "@/utils/boothShare";
import type { BoothSession } from "@/utils/boothStore";

const ALLOWED_INSTAGRAM_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
  "ig.me",
]);

function isSafeInstagramUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.port && parsed.port !== "443") return false;
    return ALLOWED_INSTAGRAM_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

type GuestStatus = "ready" | "pending" | "not-found" | "timeout" | "error";

interface GuestPhotoClientProps {
  code: string;
  initialSession?: BoothSession | null;
}

export default function GuestPhotoClient({
  code,
  initialSession = null,
}: GuestPhotoClientProps) {
  const [session, setSession] = useState<BoothSession | null>(initialSession);
  const [status, setStatus] = useState<GuestStatus>(
    initialSession ? "ready" : "pending"
  );
  const [saving, setSaving] = useState(false);
  const [savedLabel, setSavedLabel] = useState<string | null>(null);
  const [pollSeed, setPollSeed] = useState(0);
  const savedTimerRef = useRef<number | null>(null);
  const preRenderedVideoRef = useRef<{ blob: Blob; ext: string } | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
        savedTimerRef.current = null;
      }
    };
  }, []);

  // Pre-render boomerang video in background so tapping Save preserves iOS user gesture.
  useEffect(() => {
    preRenderedVideoRef.current = null;
    if (!session?.boomerangFrames || session.boomerangFrames.length <= 1) return;

    let cancelled = false;
    renderBoomerangVideoBlob(session.boomerangFrames)
      .then((video) => {
        if (!cancelled && video && video.blob.size > 0) {
          preRenderedVideoRef.current = video;
        }
      })
      .catch(() => {
        // On-demand fallback remains inside shareOrDownloadStory
      });

    return () => {
      cancelled = true;
    };
  }, [session]);

  const fetchSession = useCallback(
    async (
      signal: AbortSignal
    ): Promise<"ready" | "pending" | "not-found" | "error" | "aborted"> => {
      const requestController = new AbortController();
      const onParentAbort = () => requestController.abort();
      if (signal.aborted) return "aborted";
      signal.addEventListener("abort", onParentAbort, { once: true });
      const timeoutId = window.setTimeout(() => requestController.abort(), 10_000);

      try {
        const res = await fetch(`/api/booth/${encodeURIComponent(code)}`, {
          cache: "no-store",
          signal: requestController.signal,
        });
        if (signal.aborted) return "aborted";

        if (res.ok) {
          const data = (await res.json()) as { ok: boolean; session?: BoothSession };
          if (signal.aborted) return "aborted";
          if (data.ok && data.session) {
            setSession(data.session);
            setStatus("ready");
            return "ready";
          }
        }
        if (res.status === 400) {
          setStatus("not-found");
          return "not-found";
        }
        if (res.status >= 500) {
          setStatus("error");
          return "error";
        }
        return "pending";
      } catch {
        if (signal.aborted) return "aborted";
        return "pending";
      } finally {
        window.clearTimeout(timeoutId);
        signal.removeEventListener("abort", onParentAbort);
      }
    },
    [code]
  );

  useEffect(() => {
    if (session) return;

    const controller = new AbortController();
    let cancelled = false;
    let attempts = 0;
    let pollTimerId: number | null = null;
    const maxAttempts = 25; // ~40 seconds of automatic retry for slow field networks

    async function poll() {
      const result = await fetchSession(controller.signal);
      if (cancelled || controller.signal.aborted || result !== "pending") return;

      attempts += 1;
      if (attempts >= maxAttempts) {
        setStatus("timeout");
        return;
      }
      pollTimerId = window.setTimeout(() => {
        pollTimerId = null;
        if (!cancelled && !controller.signal.aborted) poll();
      }, 1600);
    }

    poll();

    return () => {
      cancelled = true;
      controller.abort();
      if (pollTimerId !== null) {
        window.clearTimeout(pollTimerId);
      }
    };
  }, [session, pollSeed, fetchSession]);

  const handleSave = async () => {
    if (!session || saving) return;
    setSaving(true);
    setSavedLabel(null);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
      savedTimerRef.current = null;
    }
    try {
      const outcome = await shareOrDownloadStory({
        dataUrl: session.imageDataUrl,
        boomerangFrames: session.boomerangFrames,
        preRenderedVideo: preRenderedVideoRef.current,
        title: session.eventTitle,
      });
      if (outcome === "shared" || outcome === "downloaded") {
        setSavedLabel(outcome === "shared" ? "ส่งออกแล้ว" : "เริ่มดาวน์โหลดแล้ว");
        savedTimerRef.current = window.setTimeout(() => {
          savedTimerRef.current = null;
          setSavedLabel(null);
        }, 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  const filmLook = session?.filter?.trim();
  const isBoomerang = Boolean(session?.boomerangFrames && session.boomerangFrames.length > 1);
  const saveStatusText = saving
    ? isBoomerang
      ? "กำลังเตรียมวิดีโอ…"
      : "กำลังบันทึก…"
    : savedLabel || "";

  return (
    <main
      id="main-content"
      className="min-h-dvh bg-[#F7F7F5] text-[#161615] flex flex-col justify-between px-5 py-8 sm:px-8"
    >
      <header className="mx-auto flex w-full max-w-md flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Link
          href="/"
          className="text-sm font-bold tracking-tight text-[#161615] uppercase"
        >
          CHAKARIN L.
        </Link>
        {session ? (
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-2 gap-y-1">
            <span className="break-words text-xs text-[#66625B]">{session.eventTitle}</span>
            {filmLook && filmLook.toLowerCase() !== "original" ? (
              <span className="max-w-full break-words rounded-full border border-[#DDD8CE] px-2 py-0.5 text-[11px] text-[#66625B]">
                <span className="sr-only">Film Look: </span>
                {filmLook}
              </span>
            ) : null}
          </div>
        ) : null}
      </header>

      <section className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center py-6">
        {status === "ready" && session ? (
          <>
            <h1 className="sr-only">
              {session.eventTitle || "Chakarin Studio"}
            </h1>
            <div className="w-full max-w-[300px] sm:max-w-[330px]">
              <StoryCardPreview
                imageDataUrl={session.imageDataUrl}
                boomerangFrames={session.boomerangFrames}
                alt={`${session.eventTitle} — ${session.code}`}
              />
            </div>

            <div className="mt-7 flex w-full max-w-[330px] flex-col gap-3">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#161615] px-5 py-3.5 text-sm font-medium text-[#F7F7F5] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96] disabled:opacity-60"
              >
                {savedLabel ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {saving
                    ? isBoomerang
                      ? "กำลังเตรียมวิดีโอ…"
                      : "กำลังบันทึก…"
                    : savedLabel || (isBoomerang ? "บันทึกวิดีโอ" : "บันทึกรูปภาพ")}
                </span>
              </button>
              <span className="sr-only" role="status" aria-live="polite">
                {saveStatusText}
              </span>

              {session.addYoursUrl && isSafeInstagramUrl(session.addYoursUrl) ? (
                <a
                  href={session.addYoursUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#DDD8CE] bg-white px-5 py-3.5 text-sm font-medium text-[#161615] transition-[border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-[#B8B2A6] active:scale-[0.96]"
                >
                  <Instagram className="h-4 w-4" aria-hidden="true" />
                  <span>ร่วมเล่น Add Yours บน Instagram</span>
                </a>
              ) : null}
            </div>
          </>
        ) : status === "pending" ? (
          <div
            className="flex flex-col items-center space-y-3 py-16 text-center"
            role="status"
            aria-live="polite"
          >
            <Loader2
              className="h-5 w-5 text-[#66625B] motion-safe:animate-spin"
              aria-hidden="true"
            />
            <h1 className="text-base font-medium text-[#161615]">
              กำลังรับรูปจากกล้อง รอสักครู่…
            </h1>
            <p className="text-xs leading-relaxed text-[#66625B]">
              เปิดหน้านี้ค้างไว้สักครู่ หรือบุ๊กมาร์กไว้เปิดดูภายหลังได้
            </p>
          </div>
        ) : status === "error" ? (
          <div className="space-y-4 py-16 text-center" role="status" aria-live="polite">
            <h1 className="text-base font-medium text-[#161615]">
              เซิร์ฟเวอร์ขัดข้องชั่วคราว
            </h1>
            <p className="text-xs leading-relaxed text-[#66625B]">
              ไม่สามารถดึงรูปภาพได้ในขณะนี้ กรุณาลองโหลดอีกครั้ง
            </p>
            <button
              type="button"
              onClick={() => {
                setStatus("pending");
                setPollSeed((s) => s + 1);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#161615] px-5 py-3 text-sm font-medium text-[#F7F7F5] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>ลองโหลดอีกครั้ง</span>
            </button>
          </div>
        ) : status === "timeout" ? (
          <div className="space-y-4 py-16 text-center" role="status" aria-live="polite">
            <h1 className="text-base font-medium text-[#161615]">
              ยังโหลดรูปภาพไม่สำเร็จ
            </h1>
            <p className="text-xs leading-relaxed text-[#66625B]">
              สัญญาณอินเทอร์เน็ตที่บูธอาจช้าชั่วคราว หรือลิงก์นี้อาจหมดอายุแล้ว (ภาพเก็บไว้ 7 วัน)
            </p>
            <button
              type="button"
              onClick={() => {
                setStatus("pending");
                setPollSeed((s) => s + 1);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#161615] px-5 py-3 text-sm font-medium text-[#F7F7F5] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>ลองโหลดอีกครั้ง</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4 py-16 text-center" role="status" aria-live="polite">
            <h1 className="text-base font-medium text-[#161615]">ไม่พบรหัสภาพนี้</h1>
            <Link
              href="/"
              className="inline-block rounded-lg border border-[#DDD8CE] bg-white px-5 py-2.5 text-sm text-[#161615] transition-[border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-[#B8B2A6] active:scale-[0.96]"
            >
              กลับหน้าแรก
            </Link>
          </div>
        )}
      </section>

      <footer className="mx-auto w-full max-w-md space-y-1 text-center text-xs text-[#66625B]">
        <p>ภาพนี้จะลบอัตโนมัติใน 7 วัน</p>
        <p>
          <Link href="/" className="underline underline-offset-4 decoration-[#DDD8CE] hover:text-[#161615]">
            chakarin.pics
          </Link>
        </p>
      </footer>
    </main>
  );
}
