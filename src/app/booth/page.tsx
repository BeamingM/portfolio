"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Camera, Check, RotateCcw, Settings, Share, X } from "lucide-react";
import HostSettingsDrawer, {
  CameraDeviceOption,
} from "@/components/booth/HostSettingsDrawer";
import QrCodeSvg from "@/components/booth/QrCodeSvg";
import StoryCardPreview from "@/components/booth/StoryCardPreview";
import {
  BoothConfig,
  BoothUploadState,
  captureVideoFrame,
  createSimulatedFrame,
  getDefaultBoothConfig,
  LAYOUT_OPTIONS,
  LocalBoothSession,
  previewStoryCard,
  renderStoryCard,
} from "@/utils/boothEngine";
import { FESTIVAL_FRAMES, type FestivalFrameId } from "@/utils/boothFestivals";
import { generateClientCode, shareOrDownloadStory } from "@/utils/boothShare";
import type { BoothSession } from "@/utils/boothStore";
import { triggerHaptic } from "@/utils/haptics";

type BoothPhase = "idle" | "capturing" | "choosing-frame" | "rendering" | "result";
type UploadResult = "uploaded" | "retry" | "permanent";

function toServerPayload(session: LocalBoothSession): BoothSession {
  const payload: BoothSession = {
    code: session.code,
    imageDataUrl: session.imageDataUrl,
    eventTitle: session.eventTitle,
    eventDate: session.eventDate,
    createdAt: session.createdAt,
  };
  if (session.boomerangFrames !== undefined) {
    payload.boomerangFrames = session.boomerangFrames;
  }
  if (session.filter !== undefined) {
    payload.filter = session.filter;
  }
  if (session.addYoursUrl !== undefined) {
    payload.addYoursUrl = session.addYoursUrl;
  }
  return payload;
}

const PERMANENT_UPLOAD_STATUSES = new Set([400, 403, 413, 415, 422]);

const CONFIG_STORAGE_KEY = "chakarin-booth-config-v1";
const SESSIONS_STORAGE_KEY = "chakarin-booth-recent-v1";
const UPLOADED_CODES_STORAGE_KEY = "chakarin-booth-uploaded-codes-v1";
const SESSION_TTL_MS = 7 * 86_400_000;
const RESULT_AUTO_RESET_SEC = 35;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function persistRecentSessions(sessions: LocalBoothSession[]): void {
  let list = sessions.slice(0, 12);
  while (list.length >= 0) {
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(list));
      return;
    } catch {
      if (list.length === 0) return;
      list = list.slice(0, list.length - 1);
    }
  }
}

const emptySubscribe = () => () => {};

function getBrowserOrigin(): string {
  return window.location.origin;
}

function getServerOrigin(): string {
  return "https://chakarin.pics";
}

function readStoredConfig(): BoothConfig | null {
  try {
    const savedConfig = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!savedConfig) return null;
    return { ...getDefaultBoothConfig(), ...(JSON.parse(savedConfig) as Partial<BoothConfig>) };
  } catch {
    return null;
  }
}

function readStoredUploadedCodes(): Set<string> {
  try {
    const raw = localStorage.getItem(UPLOADED_CODES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((c): c is string => typeof c === "string" && c.length > 0));
  } catch {
    return new Set();
  }
}

function recordUploadedCodes(codes: string[]): void {
  try {
    const current = readStoredUploadedCodes();
    for (const c of codes) {
      if (c) current.add(c);
    }
    const trimmed = Array.from(current).slice(-64);
    localStorage.setItem(UPLOADED_CODES_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage errors
  }
}

function readStoredSessions(): LocalBoothSession[] {
  try {
    const savedRecent = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!savedRecent) return [];
    const parsed = JSON.parse(savedRecent) as LocalBoothSession[];
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const valid = parsed.filter(
      (s) =>
        s &&
        typeof s.code === "string" &&
        s.code.length > 0 &&
        typeof s.imageDataUrl === "string" &&
        typeof s.createdAt === "number" &&
        Number.isFinite(s.createdAt) &&
        now - s.createdAt <= SESSION_TTL_MS
    );
    if (valid.length !== parsed.length) {
      persistRecentSessions(valid);
    }
    return valid;
  } catch {
    return [];
  }
}

export default function BoothPage() {
  const [config, setConfig] = useState<BoothConfig>(() => getDefaultBoothConfig());
  const [phase, setPhase] = useState<BoothPhase>("idle");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [cameras, setCameras] = useState<CameraDeviceOption[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [isSimMode, setIsSimMode] = useState(false);

  const [shotIndex, setShotIndex] = useState(0);
  const [totalShots, setTotalShots] = useState(3);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [burstProgress, setBurstProgress] = useState<number | null>(null);
  const [flashActive, setFlashActive] = useState(false);
  const [frozenPreviewUrl, setFrozenPreviewUrl] = useState<string | null>(null);

  const [draft, setDraft] = useState<{ frames: HTMLCanvasElement[]; config: BoothConfig } | null>(null);
  const [framePreview, setFramePreview] = useState("");
  const [frameError, setFrameError] = useState(false);
  const [activeSession, setActiveSession] = useState<LocalBoothSession | null>(null);
  const [recentSessions, setRecentSessions] = useState<LocalBoothSession[]>([]);
  const [pendingQueue, setPendingQueue] = useState<LocalBoothSession[]>([]);
  const [uploadStatusMap, setUploadStatusMap] = useState<Record<string, BoothUploadState>>({});
  const [resetSecondsLeft, setResetSecondsLeft] = useState(RESULT_AUTO_RESET_SEC);
  const [isSharing, setIsSharing] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const originUrl = useSyncExternalStore(
    emptySubscribe,
    getBrowserOrigin,
    getServerOrigin
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const runTokenRef = useRef(0);
  const isFlushingRef = useRef(false);
  const inFlightCodesRef = useRef<Set<string>>(new Set());
  const clearEpochRef = useRef(0);
  const configRef = useRef(config);
  const flashTimeoutRef = useRef<number | null>(null);
  const cameraRetryTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const clearBoothTimers = useCallback(() => {
    if (flashTimeoutRef.current !== null) {
      window.clearTimeout(flashTimeoutRef.current);
      flashTimeoutRef.current = null;
    }
    if (cameraRetryTimeoutRef.current !== null) {
      window.clearTimeout(cameraRetryTimeoutRef.current);
      cameraRetryTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      runTokenRef.current += 1;
      clearBoothTimers();
    };
  }, [clearBoothTimers]);

  // Hydrate saved config & recent sessions on client mount asynchronously
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const storedConfig = readStoredConfig();
      if (storedConfig) setConfig(storedConfig);
      const storedSessions = readStoredSessions();
      if (storedSessions.length > 0) {
        setRecentSessions(storedSessions);
        const confirmed = readStoredUploadedCodes();
        const initialStatuses: Record<string, BoothUploadState> = {};
        const offlineSessions: LocalBoothSession[] = [];
        for (const s of storedSessions) {
          if (confirmed.has(s.code)) {
            initialStatuses[s.code] = "uploaded";
          } else {
            initialStatuses[s.code] = "offline";
            offlineSessions.push(s);
          }
        }
        setUploadStatusMap((prev) => ({ ...initialStatuses, ...prev }));
        if (offlineSessions.length > 0) {
          setPendingQueue((prev) => {
            const existingCodes = new Set(prev.map((item) => item.code));
            const toAdd = offlineSessions.filter((item) => !existingCodes.has(item.code));
            return toAdd.length > 0 ? [...prev, ...toAdd] : prev;
          });
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const updateConfig = useCallback((patch: Partial<BoothConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors on config
      }
      return next;
    });
  }, []);

  const refreshCameras = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices
        .filter((d) => d.kind === "videoinput")
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `กล้องตัวที่ ${idx + 1}`,
        }));
      setCameras(videoInputs);
    } catch {
      // Permission not yet granted or unsupported
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((devices) => {
          if (!active) return;
          const videoInputs = devices
            .filter((d) => d.kind === "videoinput")
            .map((d, idx) => ({
              deviceId: d.deviceId,
              label: d.label || `กล้องตัวที่ ${idx + 1}`,
            }));
          setCameras(videoInputs);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, []);

  const stopMediaTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCameraStream = useCallback(() => {
    stopMediaTracks();
    setCameraReady(false);
  }, [stopMediaTracks]);

  // Upload helper with timeout and offline queue fallback
  const uploadSessionToServer = useCallback(async (session: LocalBoothSession): Promise<UploadResult> => {
    const epoch = clearEpochRef.current;
    try {
      const res = await fetch("/api/booth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toServerPayload(session)),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        if (PERMANENT_UPLOAD_STATUSES.has(res.status)) {
          if (epoch === clearEpochRef.current) {
            setUploadStatusMap((prev) => ({
              ...prev,
              [session.code]: "failed",
            }));
          }
          return "permanent";
        }
        return "retry";
      }
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; code?: string }
        | null;
      const finalCode =
        data?.code && typeof data.code === "string" ? data.code : session.code;
      if (epoch !== clearEpochRef.current) {
        return "uploaded";
      }
      if (finalCode !== session.code) {
        const updatedSession: LocalBoothSession = { ...session, code: finalCode };
        setActiveSession((curr) =>
          curr && curr.code === session.code && curr.createdAt === session.createdAt
            ? updatedSession
            : curr
        );
        setRecentSessions((prev) => {
          const next = prev.map((s) =>
            s.code === session.code && s.createdAt === session.createdAt
              ? updatedSession
              : s
          );
          persistRecentSessions(next);
          return next;
        });
      }
      recordUploadedCodes([session.code, finalCode]);
      setUploadStatusMap((prev) => ({
        ...prev,
        [session.code]: "uploaded",
        [finalCode]: "uploaded",
      }));
      return "uploaded";
    } catch {
      return "retry";
    }
  }, []);

  const handleRetryUpload = useCallback(
    async (session: LocalBoothSession) => {
      if (inFlightCodesRef.current.has(session.code)) return;
      const epoch = clearEpochRef.current;
      inFlightCodesRef.current.add(session.code);
      setUploadStatusMap((prev) => ({ ...prev, [session.code]: "uploading" }));
      try {
        const result = await uploadSessionToServer(session);
        if (epoch !== clearEpochRef.current) return;
        if (result === "retry") {
          setUploadStatusMap((prev) => ({ ...prev, [session.code]: "offline" }));
          setPendingQueue((prev) =>
            prev.some((item) => item.code === session.code) ? prev : [...prev, session]
          );
        } else {
          if (result === "permanent") {
            setUploadStatusMap((prev) => ({ ...prev, [session.code]: "failed" }));
          }
          setPendingQueue((prev) => prev.filter((item) => item.code !== session.code));
        }
      } finally {
        inFlightCodesRef.current.delete(session.code);
      }
    },
    [uploadSessionToServer]
  );

  const flushPendingQueue = useCallback(async () => {
    if (isFlushingRef.current || pendingQueue.length === 0) return;
    isFlushingRef.current = true;
    const epoch = clearEpochRef.current;
    try {
      const stillPending: LocalBoothSession[] = [];
      const attempted = new Set<string>();
      for (const item of pendingQueue) {
        if (epoch !== clearEpochRef.current) break;
        if (inFlightCodesRef.current.has(item.code)) continue;
        attempted.add(item.code);
        inFlightCodesRef.current.add(item.code);
        let result: UploadResult;
        try {
          result = await uploadSessionToServer(item);
        } finally {
          inFlightCodesRef.current.delete(item.code);
        }
        if (epoch !== clearEpochRef.current) break;
        if (result === "retry") {
          stillPending.push(item);
          setUploadStatusMap((prev) => ({ ...prev, [item.code]: "offline" }));
        }
      }
      if (epoch === clearEpochRef.current) {
        setPendingQueue((current) => [
          ...stillPending,
          ...current.filter((item) => !attempted.has(item.code)),
        ]);
      }
    } finally {
      isFlushingRef.current = false;
    }
  }, [pendingQueue, uploadSessionToServer]);

  useEffect(() => {
    if (pendingQueue.length === 0) return;
    const timer = window.setInterval(() => {
      flushPendingQueue();
    }, 4500);
    const onOnline = () => flushPendingQueue();
    window.addEventListener("online", onOnline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", onOnline);
    };
  }, [pendingQueue.length, flushPendingQueue]);

  // Wake camera ONLY during capturing phase; keep stopped in idle/result to save battery
  useEffect(() => {
    if (phase !== "capturing" || isSimMode) {
      stopMediaTracks();
      return;
    }

    let cancelled = false;
    let activeStream: MediaStream | null = null;
    let cleanupLoadedData: (() => void) | null = null;
    const trackEndedCleanups: Array<() => void> = [];

    const waitForVideoFrame = (video: HTMLVideoElement): Promise<void> => {
      if (video.readyState >= 2 && video.videoWidth > 0) {
        return Promise.resolve();
      }
      return new Promise((resolve, reject) => {
        const onReady = () => {
          if (video.videoWidth > 0) {
            cleanup();
            resolve();
          }
        };
        const onError = () => {
          cleanup();
          reject(new Error("Video stream failed to load"));
        };
        const timer = window.setTimeout(() => {
          cleanup();
          reject(new Error("Camera frame timeout"));
        }, 8000);
        const cleanup = () => {
          window.clearTimeout(timer);
          video.removeEventListener("loadeddata", onReady);
          video.removeEventListener("resize", onReady);
          video.removeEventListener("error", onError);
        };
        cleanupLoadedData = () => {
          cleanup();
          resolve();
        };
        video.addEventListener("loadeddata", onReady);
        video.addEventListener("resize", onReady);
        video.addEventListener("error", onError);
      });
    };

    async function startStream() {
      setCameraError(null);
      setCameraReady(false);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("เบราว์เซอร์นี้ไม่รองรับการเปิดกล้อง");
        return;
      }

      try {
        const videoConstraint: MediaTrackConstraints = selectedCameraId
          ? {
              deviceId: { exact: selectedCameraId },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            }
          : {
              facingMode: "user",
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            };

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraint,
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        activeStream = stream;
        streamRef.current = stream;

        for (const track of stream.getVideoTracks()) {
          const onTrackEnded = () => {
            if (cancelled) return;
            runTokenRef.current += 1;
            stopMediaTracks();
            setCameraReady(false);
            setCameraError("การเชื่อมต่อกล้องถูกตัด กรุณาลองใหม่อีกครั้ง");
          };
          track.addEventListener("ended", onTrackEnded);
          trackEndedCleanups.push(() => track.removeEventListener("ended", onTrackEnded));
        }

        const video = videoRef.current;
        if (!video) {
          stream.getTracks().forEach((t) => t.stop());
          setCameraError("ไม่พบพื้นที่แสดงภาพกล้อง กรุณาลองใหม่อีกครั้ง");
          return;
        }

        video.srcObject = stream;
        try {
          await video.play();
        } catch {
          if (cancelled) return;
          stopMediaTracks();
          setCameraReady(false);
          setCameraError("เบราว์เซอร์ไม่สามารถเปิดเล่นภาพกล้องได้ กรุณาลองใหม่อีกครั้ง");
          return;
        }

        await waitForVideoFrame(video);
        if (cancelled) return;

        setCameraReady(true);
        refreshCameras();
      } catch (err) {
        if (cancelled) return;
        stopMediaTracks();
        setCameraReady(false);
        const msg =
          err instanceof Error && err.name === "NotAllowedError"
            ? "ยังไม่ได้อนุญาตสิทธิ์การใช้งานกล้อง"
            : "ไม่พบกล้องที่เชื่อมต่ออยู่";
        setCameraError(msg);
      }
    }

    startStream();

    return () => {
      cancelled = true;
      cleanupLoadedData?.();
      for (const cleanup of trackEndedCleanups) cleanup();
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop());
      }
      stopMediaTracks();
    };
  }, [phase, isSimMode, selectedCameraId, stopMediaTracks, refreshCameras]);

  // Execute countdown & capture sequence once camera stream is active
  useEffect(() => {
    if (phase !== "capturing") return;
    if (!isSimMode && !cameraReady) return;

    const token = ++runTokenRef.current;
    const isStale = () => runTokenRef.current !== token;
    let handedOffToRender = false;

    async function runSequence() {
      const activeConfig = configRef.current;
      const layoutMeta =
        LAYOUT_OPTIONS.find((l) => l.id === activeConfig.layout) || LAYOUT_OPTIONS[0];
      const shotsNeeded = layoutMeta.shotCount;
      setTotalShots(shotsNeeded);
      setShotIndex(0);
      setFrozenPreviewUrl(null);
      setBurstProgress(null);

      const capturedFrames: HTMLCanvasElement[] = [];

      if (activeConfig.layout === "boomerang") {
        for (let c = activeConfig.countdownSec; c >= 1; c--) {
          if (isStale()) return;
          setCountdown(c);
          await sleep(1000);
        }
        if (isStale()) return;
        setCountdown(null);
        setFlashActive(true);
        triggerHaptic("snap");
        if (flashTimeoutRef.current !== null) {
          window.clearTimeout(flashTimeoutRef.current);
        }
        flashTimeoutRef.current = window.setTimeout(() => {
          flashTimeoutRef.current = null;
          setFlashActive(false);
        }, 110);

        for (let i = 0; i < shotsNeeded; i++) {
          if (isStale()) return;
          setBurstProgress(Math.round(((i + 1) / shotsNeeded) * 100));
          const frame = isSimMode
            ? createSimulatedFrame(i, shotsNeeded, activeConfig.eventTitle)
            : videoRef.current
            ? captureVideoFrame(videoRef.current, activeConfig.mirrorPreview)
            : createSimulatedFrame(i, shotsNeeded, activeConfig.eventTitle);
          capturedFrames.push(frame);
          if (i < shotsNeeded - 1) {
            await sleep(220);
          }
        }
      } else {
        for (let i = 0; i < shotsNeeded; i++) {
          if (isStale()) return;
          setShotIndex(i);
          for (let c = activeConfig.countdownSec; c >= 1; c--) {
            if (isStale()) return;
            setCountdown(c);
            await sleep(1000);
          }
          if (isStale()) return;
          setCountdown(null);
          setFlashActive(true);
          triggerHaptic("snap");

          const frame = isSimMode
            ? createSimulatedFrame(i, shotsNeeded, activeConfig.eventTitle)
            : videoRef.current
            ? captureVideoFrame(videoRef.current, activeConfig.mirrorPreview)
            : createSimulatedFrame(i, shotsNeeded, activeConfig.eventTitle);
          capturedFrames.push(frame);
          setFrozenPreviewUrl(frame.toDataURL("image/jpeg", 0.72));

          await sleep(110);
          if (isStale()) return;
          setFlashActive(false);

          await sleep(850);
          if (isStale()) return;
          setFrozenPreviewUrl(null);
        }
      }

      if (isStale()) return;
      handedOffToRender = true;
      stopCameraStream();
      setDraft({ frames: capturedFrames, config: activeConfig });
      setFramePreview(previewStoryCard(capturedFrames, activeConfig));
      setFrameError(false);
      setPhase("choosing-frame");
    }

    runSequence();

    return () => {
      if (!handedOffToRender) {
        runTokenRef.current += 1;
      }
    };
  }, [
    phase,
    cameraReady,
    isSimMode,
    stopCameraStream,
  ]);

  function selectFrame(festivalFrame?: FestivalFrameId) {
    if (!draft) return;
    const config = { ...draft.config, festivalFrame };
    setDraft({ ...draft, config });
    setFramePreview(previewStoryCard(draft.frames, config));
    setFrameError(false);
  }

  async function confirmFrame() {
    if (!draft || phase !== "choosing-frame") return;
    const token = ++runTokenRef.current;
    const isStale = () => runTokenRef.current !== token;
    const { frames: capturedFrames, config: activeConfig } = draft;
    setPhase("rendering");

    let rendered;
    try {
      rendered = await renderStoryCard(capturedFrames, activeConfig);
    } catch (err) {
      console.error("[BOOTH_RENDER_ERROR]", err);
      if (!isStale()) {
        setFrameError(true);
        setPhase("choosing-frame");
      }
      return;
    }
    if (isStale()) return;

    const code = generateClientCode();
    const session: LocalBoothSession = {
      code,
      imageDataUrl: rendered.dataUrl,
      thumbnailDataUrl: rendered.thumbnailDataUrl,
      boomerangFrames: rendered.boomerangFrames,
      eventTitle: activeConfig.eventTitle.trim() || "Chakarin Studio",
      eventDate: activeConfig.eventDate.trim(),
      filter: activeConfig.filter,
      addYoursUrl: activeConfig.addYoursUrl.trim() || undefined,
      createdAt: Date.now(),
    };

    if (activeConfig.autoSaveLocal) {
      const a = document.createElement("a");
      a.href = rendered.dataUrl;
      a.download = `chakarin-${code}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }

    setDraft(null);
    setFramePreview("");
    setActiveSession(session);
    setRecentSessions((prev) => {
      const next = [session, ...prev.filter((s) => s.code !== session.code)].slice(0, 12);
      persistRecentSessions(next);
      return next;
    });

    setUploadStatusMap((prev) => ({ ...prev, [code]: "uploading" }));
    setResetSecondsLeft(RESULT_AUTO_RESET_SEC);
    setPhase("result");

    // Background upload (UI never blocks on network speed)
    const uploadEpoch = clearEpochRef.current;
    inFlightCodesRef.current.add(code);
    let uploadResult: UploadResult;
    try {
      uploadResult = await uploadSessionToServer(session);
    } finally {
      inFlightCodesRef.current.delete(code);
    }
    if (uploadEpoch !== clearEpochRef.current) return;
    if (uploadResult === "retry") {
      setUploadStatusMap((prev) => ({ ...prev, [code]: "offline" }));
      setPendingQueue((prev) =>
        prev.some((item) => item.code === session.code) ? prev : [...prev, session]
      );
    } else if (uploadResult === "permanent") {
      setUploadStatusMap((prev) => ({ ...prev, [code]: "failed" }));
    }
  }

  const startSession = useCallback(() => {
    if (settingsOpen || phase !== "idle") return;
    triggerHaptic("light");
    setCameraError(null);
    setShareFeedback(null);
    setIsSimMode(false);
    setPhase("capturing");
  }, [settingsOpen, phase]);

  const cancelToIdle = useCallback(() => {
    runTokenRef.current += 1;
    clearBoothTimers();
    stopCameraStream();
    setFlashActive(false);
    setCountdown(null);
    setBurstProgress(null);
    setFrozenPreviewUrl(null);
    setCameraError(null);
    setIsSimMode(false);
    setShareFeedback(null);
    setDraft(null);
    setFramePreview("");
    setPhase("idle");
  }, [clearBoothTimers, stopCameraStream]);

  // Release camera and reset cleanly when the tab is hidden or page is unloaded.
  useEffect(() => {
    if (phase !== "capturing") return;
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        cancelToIdle();
      }
    };
    const onPageHide = () => {
      cancelToIdle();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [phase, cancelToIdle]);

  // Keyboard / Bluetooth remote trigger (Space / Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen) return;
      if (e.code === "Space" || e.code === "Enter") {
        const target = e.target as HTMLElement | null;
        if (target && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName)) {
          return;
        }
        e.preventDefault();
        if (phase === "idle") {
          startSession();
        } else if (phase === "result") {
          cancelToIdle();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, settingsOpen, startSession, cancelToIdle]);

  // Auto-return countdown tick on Result screen
  useEffect(() => {
    if (phase !== "result" || settingsOpen || isSharing) return;
    const timer = window.setInterval(() => {
      setResetSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, settingsOpen, isSharing]);

  // Return to Eco Standby when countdown reaches zero
  useEffect(() => {
    if (phase !== "result" || settingsOpen || isSharing || resetSecondsLeft !== 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      cancelToIdle();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [phase, settingsOpen, isSharing, resetSecondsLeft, cancelToIdle]);

  const guestShareUrl = useMemo(() => {
    if (!activeSession) return "";
    const base =
      config.qrOriginMode === "chakarin.pics" ? "https://chakarin.pics" : originUrl;
    return `${base.replace(/\/+$/, "")}/p/${activeSession.code}`;
  }, [activeSession, config.qrOriginMode, originUrl]);

  const handleAirDropOrShare = async () => {
    if (!activeSession || isSharing) return;
    setIsSharing(true);
    setShareFeedback(null);
    try {
      const outcome = await shareOrDownloadStory({
        dataUrl: activeSession.imageDataUrl,
        boomerangFrames: activeSession.boomerangFrames,
        title: activeSession.eventTitle,
      });
      if (outcome === "shared") {
        setShareFeedback("ส่งไฟล์เรียบร้อยแล้ว");
      } else if (outcome === "downloaded") {
        setShareFeedback("บันทึกไฟล์ลงเครื่องแล้ว");
      }
      setResetSecondsLeft(RESULT_AUTO_RESET_SEC);
    } finally {
      setIsSharing(false);
    }
  };

  const activeUploadState: BoothUploadState | null = activeSession
    ? uploadStatusMap[activeSession.code] || "offline"
    : null;

  return (
    <main
      id="main-content"
      lang="th"
      className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#141413] text-[#F7F7F5] select-none"
    >
      {/* Top Bar */}
      <header className="relative z-20 flex items-center justify-between px-5 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          {phase !== "idle" ? (
            <button
              type="button"
              onClick={cancelToIdle}
              aria-label="กลับหน้าหลัก"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#2E2E2B] bg-[#1C1C1A] text-[#F7F7F5] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
          <span className="text-sm font-medium text-[#D6D3CB]">
            {config.eventTitle || "Chakarin Studio"}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="ตั้งค่าตู้ถ่ายรูป"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#2E2E2B] bg-[#1C1C1A] text-[#D6D3CB] transition-[color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:text-[#F7F7F5] enabled:active:scale-[0.96]"
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>

      {/* PHASE 1: Eco Standby (camera sensor off) */}
      {phase === "idle" && (
        <section className="relative flex flex-1 flex-col items-center justify-center px-6 pb-12 text-center">
          <button
            type="button"
            onClick={startSession}
            aria-label={`แตะหน้าจอเพื่อถ่ายรูป — ${config.eventTitle || "Chakarin Studio"}`}
            className="peer absolute inset-0 h-full w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF9500]"
          >
            <span className="sr-only">แตะหน้าจอเพื่อถ่ายรูป</span>
          </button>
          <div className="pointer-events-none relative z-10 max-w-lg space-y-5 peer-active:[&_.booth-cta]:scale-[0.96]">
            <h1 className="font-serif text-4xl font-normal italic tracking-tight text-[#F7F7F5] sm:text-5xl">
              {config.eventTitle || "Chakarin Studio"}
            </h1>
            {config.eventDate ? (
              <p className="text-sm text-[#A39F96]">{config.eventDate}</p>
            ) : null}

            <div className="pt-6">
              <span className="booth-cta inline-flex items-center gap-2.5 rounded-full bg-[#F7F7F5] px-7 py-3.5 text-base font-medium text-[#141413] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]">
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>แตะหน้าจอเพื่อถ่ายรูป</span>
              </span>
            </div>

            {pendingQueue.length > 0 ? (
              <p className="pt-2 text-xs tabular-nums text-[#A39F96]">
                รอส่งรูปค้างอยู่ {pendingQueue.length} รายการ
              </p>
            ) : null}
          </div>
        </section>
      )}

      {/* PHASE 2: Capturing */}
      {phase === "capturing" && (
        <div className="relative flex flex-1 flex-col items-center justify-center px-4 pb-6 sm:px-8">
          {cameraError && !isSimMode ? (
            <div className="max-w-sm space-y-4 rounded-xl border border-[#2E2E2B] bg-[#1A1A18] p-6 text-center">
              <p className="text-base font-medium text-[#F7F7F5]">{cameraError}</p>
              <p className="text-xs leading-relaxed text-[#A39F96]">
                ตรวจสอบสายต่อกล้องหรือกดอนุญาตสิทธิ์กล้องในเบราว์เซอร์ แล้วลองใหม่อีกครั้ง
              </p>
              <div className="flex flex-col gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCameraError(null);
                    setPhase("idle");
                    if (cameraRetryTimeoutRef.current !== null) {
                      window.clearTimeout(cameraRetryTimeoutRef.current);
                    }
                    cameraRetryTimeoutRef.current = window.setTimeout(() => {
                      cameraRetryTimeoutRef.current = null;
                      setPhase("capturing");
                    }, 50);
                  }}
                  className="rounded-lg bg-[#F7F7F5] px-4 py-2.5 text-sm font-medium text-[#141413] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96]"
                >
                  ลองเชื่อมต่อกล้องอีกครั้ง
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCameraError(null);
                    setIsSimMode(true);
                  }}
                  className="rounded-lg border border-[#2E2E2B] bg-[#141413] px-4 py-2.5 text-sm text-[#D6D3CB] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96]"
                >
                  ใช้ภาพจำลองทดสอบ
                </button>
              </div>
            </div>
          ) : (
            <div className="relative flex h-full max-h-[78dvh] w-full max-w-4xl items-center justify-center overflow-hidden rounded-lg border border-[#2A2A27] bg-black">
              {isSimMode ? (
                <div className="flex h-full w-full items-center justify-center bg-[#21201E] text-sm text-[#A39F96]">
                  โหมดภาพจำลองสำหรับทดสอบ
                </div>
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                  style={{
                    transform: config.mirrorPreview ? "scaleX(-1)" : undefined,
                  }}
                />
              )}

              {frozenPreviewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={frozenPreviewUrl}
                  alt="ภาพที่เพิ่งถ่าย"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : null}

              {/* Top shot indicator */}
              {config.layout !== "boomerang" ? (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 text-sm font-medium tabular-nums text-[#F7F7F5]">
                  {shotIndex + 1} / {totalShots}
                </div>
              ) : (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 text-sm font-medium tabular-nums text-[#F7F7F5]">
                  {burstProgress !== null
                    ? `กำลังบันทึกภาพเคลื่อนไหว ${burstProgress}%`
                    : "เตรียมขยับท่าทาง"}
                </div>
              )}

              {/* Countdown */}
              {countdown !== null ? (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="text-[120px] font-light leading-none tabular-nums text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)] sm:text-[160px]">
                    {countdown}
                  </span>
                </div>
              ) : null}

              {/* White shutter flash */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-100 ease-out ${
                  flashActive ? "opacity-95" : "opacity-0"
                }`}
              />
            </div>
          )}
        </div>
      )}

      {phase === "choosing-frame" && draft && (
        <section className="flex min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto px-5 pb-6 sm:flex-row sm:justify-center sm:gap-10">
          <div className="w-[min(42vw,10rem)] shrink-0 sm:w-[min(35vw,32dvh,16rem)]">
            <StoryCardPreview imageDataUrl={framePreview} alt="ตัวอย่างรูปพร้อมกรอบ" />
          </div>
          <div className="w-full max-w-xs space-y-3">
            <h1 className="text-xl font-medium">เลือกกรอบรูป</h1>
            <div className="grid grid-cols-2 gap-2" aria-label="กรอบรูป" role="group">
              {[{ id: undefined, label: "กรอบเดิม", paper: "#F7F7F5" }, ...FESTIVAL_FRAMES].map((frame) => (
                <button
                  key={frame.id ?? "default"}
                  type="button"
                  aria-pressed={frame.id === draft.config.festivalFrame}
                  onClick={() => selectFrame(frame.id)}
                  className="flex min-h-11 items-center gap-2 rounded border border-[#48463F] px-2 text-left text-sm aria-pressed:border-[#F3E2C1] aria-pressed:bg-[#332F28]"
                >
                  <span className="size-3 shrink-0 rounded-full border border-white/40" style={{ background: frame.paper }} aria-hidden="true" />
                  {frame.label}
                </button>
              ))}
            </div>
            {frameError && <p role="alert" className="text-sm text-[#F0AA97]">จัดรูปไม่สำเร็จ ลองกดยืนยันอีกครั้ง</p>}
            <button
              type="button"
              onClick={confirmFrame}
              className="min-h-11 w-full rounded bg-[#F7F7F5] px-4 py-2 font-medium text-[#141413]"
            >
              ใช้กรอบนี้
            </button>
          </div>
        </section>
      )}

      {/* PHASE 3: Rendering */}
      {phase === "rendering" && (
        <div className="flex flex-1 items-center justify-center px-6">
          <p role="status" aria-live="polite" className="text-base text-[#D6D3CB]">
            กำลังจัดภาพสักครู่…
          </p>
        </div>
      )}

      {/* PHASE 4: Result (Instant Short QR + AirDrop) */}
      {phase === "result" && activeSession && (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-5 pb-8 sm:flex-row sm:gap-12 sm:px-10">
          <div className="w-[220px] shrink-0 sm:w-[270px] md:w-[300px]">
            <StoryCardPreview
              imageDataUrl={activeSession.imageDataUrl}
              boomerangFrames={activeSession.boomerangFrames}
              alt={activeSession.eventTitle}
            />
          </div>

          <div className="flex max-w-xs flex-col items-center text-center sm:items-start sm:text-left">
            {activeUploadState === "uploaded" && (
              <div className="rounded-lg bg-white p-3.5 shadow-sm">
                <QrCodeSvg value={guestShareUrl} size={196} />
              </div>
            )}

            <div className="mt-4 space-y-1">
              {activeUploadState === "uploaded" && (
                <p className="break-all text-sm font-medium text-[#F7F7F5]">ลิงก์รับรูปพร้อมแล้ว</p>
              )}
              <p role="status" aria-live="polite" className="text-xs text-[#A39F96]">
                {activeUploadState === "uploading" && "กำลังส่งภาพขึ้นเว็บ…"}
                {activeUploadState === "uploaded" && "สแกนคิวอาร์โค้ดเพื่อบันทึกลงมือถือ"}
                {activeUploadState === "offline" &&
                  "ส่งรูปขึ้นเว็บไม่สำเร็จ บันทึกหรือแชร์รูปจากเครื่องนี้ได้"}
                {activeUploadState === "failed" &&
                  "ข้อมูลภาพไม่ผ่านการตรวจสอบ ส่งขึ้นเว็บไม่ได้ กรุณาบันทึกหรือแชร์จากเครื่องนี้"}
              </p>
              <span className="sr-only" role="status" aria-live="polite">
                {shareFeedback ?? ""}
              </span>
            </div>

            <div className="mt-5 flex w-full flex-col gap-2.5">
              <button
                type="button"
                onClick={handleAirDropOrShare}
                disabled={isSharing}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#F7F7F5] px-5 py-3 text-sm font-medium text-[#141413] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96] disabled:opacity-60"
              >
                {shareFeedback ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Share className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{shareFeedback || "ส่งผ่าน AirDrop หรือแชร์ไฟล์"}</span>
              </button>

              <button
                type="button"
                onClick={cancelToIdle}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#2E2E2B] bg-[#1C1C1A] px-5 py-3 text-sm text-[#F7F7F5] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[#262623] enabled:active:scale-[0.96]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>ถ่ายคิวถัดไป</span>
              </button>
            </div>

            <p className="mt-3 text-xs tabular-nums text-[#8E8B82]">
              กลับหน้าแรกอัตโนมัติใน {resetSecondsLeft} วินาที
            </p>
          </div>
        </div>
      )}

      {/* Host Settings Drawer */}
      <HostSettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        config={config}
        onUpdateConfig={updateConfig}
        cameras={cameras}
        selectedCameraId={selectedCameraId}
        onSelectCamera={setSelectedCameraId}
        onRefreshCameras={refreshCameras}
        recentSessions={recentSessions}
        uploadStatusMap={uploadStatusMap}
        onRetryUpload={handleRetryUpload}
        onOpenSession={(session) => {
          runTokenRef.current += 1;
          clearBoothTimers();
          stopCameraStream();
          setFlashActive(false);
          setDraft(null);
          setFramePreview("");
          setActiveSession(session);
          setResetSecondsLeft(RESULT_AUTO_RESET_SEC);
          setShareFeedback(null);
          setPhase("result");
        }}
        onClearRecent={() => {
          clearEpochRef.current += 1;
          setRecentSessions([]);
          setPendingQueue([]);
          setUploadStatusMap({});
          try {
            localStorage.removeItem(SESSIONS_STORAGE_KEY);
            localStorage.removeItem(UPLOADED_CODES_STORAGE_KEY);
          } catch {
            // Ignore
          }
        }}
        pendingUploadCount={pendingQueue.length}
      />
    </main>
  );
}
