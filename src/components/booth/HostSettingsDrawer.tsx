"use client";

import { useEffect, useRef } from "react";
import { RefreshCw, Trash2, X } from "lucide-react";
import {
  BoothConfig,
  BoothUploadState,
  FILTER_OPTIONS,
  LAYOUT_OPTIONS,
  LocalBoothSession,
} from "@/utils/boothEngine";
import { FESTIVAL_FRAMES } from "@/utils/boothFestivals";

export interface CameraDeviceOption {
  deviceId: string;
  label: string;
}

interface HostSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  config: BoothConfig;
  onUpdateConfig: (patch: Partial<BoothConfig>) => void;
  cameras: CameraDeviceOption[];
  selectedCameraId: string;
  onSelectCamera: (id: string) => void;
  onRefreshCameras: () => void;
  recentSessions: LocalBoothSession[];
  uploadStatusMap: Record<string, BoothUploadState>;
  onRetryUpload: (session: LocalBoothSession) => void;
  onOpenSession: (session: LocalBoothSession) => void;
  onClearRecent: () => void;
  pendingUploadCount: number;
}

export default function HostSettingsDrawer({
  open,
  onClose,
  config,
  onUpdateConfig,
  cameras,
  selectedCameraId,
  onSelectCamera,
  onRefreshCameras,
  recentSessions,
  uploadStatusMap,
  onRetryUpload,
  onOpenSession,
  onClearRecent,
  pendingUploadCount,
}: HostSettingsDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pointerDownOutsideRef = useRef(false);

  // Synchronize native <dialog> showModal()/close() with React state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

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

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    } else {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      id="host-settings-drawer"
      closedby="any"
      aria-labelledby="booth-settings-title"
      onClose={() => {
        if (open) onClose();
      }}
      className="host-drawer-dialog fixed inset-y-0 right-0 left-auto ml-auto mr-0 my-0 p-0 border-0 bg-transparent w-full max-w-md h-[100svh] max-h-none z-50 overscroll-contain"
    >
      <aside
        onWheel={(e) => e.stopPropagation()}
        style={{ overscrollBehavior: "contain" }}
        className="flex h-[100svh] w-full flex-col border-l border-[#2A2A27] bg-[#1A1A18] text-[#F7F7F5]"
      >
        <div className="flex items-center justify-between border-b border-[#2A2A27] px-5 py-4">
          <div>
            <h2
              id="booth-settings-title"
              className="text-base font-medium text-[#F7F7F5]"
            >
              ตั้งค่างาน
            </h2>
            <p className="text-xs text-[#A39F96]">
              ตั้งค่าไว้ครั้งเดียว แขกหน้างานไม่ต้องเลือกเอง
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="ปิดหน้าตั้งค่า"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-[#2E2E2B] text-[#F7F7F5] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[#262623] enabled:active:scale-[0.96]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 py-5">
          {/* Camera Source */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="camera-select"
                className="text-sm font-medium text-[#F7F7F5]"
              >
                กล้องที่ใช้งาน
              </label>
              <button
                type="button"
                onClick={onRefreshCameras}
                className="inline-flex min-h-8 items-center gap-1.5 rounded px-2 text-xs text-[#A39F96] transition-[color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:text-[#F7F7F5] enabled:active:scale-[0.96]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>รีเฟรช</span>
              </button>
            </div>
            <select
              id="camera-select"
              autoComplete="off"
              value={selectedCameraId}
              onChange={(e) => onSelectCamera(e.target.value)}
              className="w-full rounded-md border border-[#2E2E2B] bg-[#141413] px-3 py-2 text-base sm:text-sm text-[#F7F7F5] focus:border-[#F7F7F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF9500]"
            >
              <option value="">กล้องอัตโนมัติของเครื่อง</option>
              {cameras.map((cam, idx) => (
                <option key={cam.deviceId || idx} value={cam.deviceId}>
                  {cam.label || `กล้องตัวที่ ${idx + 1}`}
                </option>
              ))}
            </select>
            <label className="flex cursor-pointer items-center justify-between pt-1 text-sm text-[#D6D3CB]">
              <span>กลับภาพซ้ายขวาเหมือนกระจก</span>
              <input
                type="checkbox"
                checked={config.mirrorPreview}
                onChange={(e) => onUpdateConfig({ mirrorPreview: e.target.checked })}
                className="h-6 w-6 accent-[#F7F7F5]"
              />
            </label>
          </section>

          {/* Event Details */}
          <section className="space-y-3 border-t border-[#2A2A27] pt-5">
            <h3 className="text-sm font-medium text-[#F7F7F5]">ข้อมูลบนรูปภาพ</h3>
            <div className="space-y-1.5">
              <label htmlFor="event-title" className="block text-xs text-[#A39F96]">
                ชื่องาน
              </label>
              <input
                id="event-title"
                type="text"
                autoComplete="off"
                value={config.eventTitle}
                onChange={(e) => onUpdateConfig({ eventTitle: e.target.value })}
                placeholder="เช่น TU Photo Exhibition"
                maxLength={60}
                className="w-full rounded-md border border-[#2E2E2B] bg-[#141413] px-3 py-2 text-base sm:text-sm text-[#F7F7F5] placeholder:text-[#9A968D] focus:border-[#F7F7F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF9500]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="event-date" className="block text-xs text-[#A39F96]">
                วันที่หรือสถานที่
              </label>
              <input
                id="event-date"
                type="text"
                autoComplete="off"
                value={config.eventDate}
                onChange={(e) => onUpdateConfig({ eventDate: e.target.value })}
                placeholder="14 November 2026"
                maxLength={40}
                className="w-full rounded-md border border-[#2E2E2B] bg-[#141413] px-3 py-2 text-base sm:text-sm text-[#F7F7F5] placeholder:text-[#9A968D] focus:border-[#F7F7F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF9500]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="add-yours-url" className="block text-xs text-[#A39F96]">
                ลิงก์สติกเกอร์ Add Yours บน Instagram (ไม่บังคับ)
              </label>
              <input
                id="add-yours-url"
                type="url"
                autoComplete="off"
                value={config.addYoursUrl}
                onChange={(e) => onUpdateConfig({ addYoursUrl: e.target.value })}
                placeholder="https://www.instagram.com/stories/…"
                className="w-full rounded-md border border-[#2E2E2B] bg-[#141413] px-3 py-2 text-base sm:text-sm text-[#F7F7F5] placeholder:text-[#9A968D] focus:border-[#F7F7F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF9500]"
              />
            </div>
          </section>

          {/* Layout */}
          <section className="space-y-2.5 border-t border-[#2A2A27] pt-5">
            <h3 className="text-sm font-medium text-[#F7F7F5]">รูปแบบภาพ (9:16)</h3>
            <div className="grid grid-cols-3 gap-2">
              {LAYOUT_OPTIONS.map((item) => {
                const active = config.layout === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateConfig({ layout: item.id })}
                    className={`rounded-md border px-2.5 py-2.5 text-center text-xs font-medium transition-[border-color,background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96] ${
                      active
                        ? "border-[#F7F7F5] bg-[#F7F7F5] text-[#141413]"
                        : "border-[#2E2E2B] bg-[#141413] text-[#D6D3CB] hover:border-[#4A4A44]"
                    }`}
                  >
                    {item.labelTh}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Context Filter */}
          <section className="space-y-2.5 border-t border-[#2A2A27] pt-5">
            <h3 className="text-sm font-medium text-[#F7F7F5]">โทนสีประจำงาน</h3>
            <div className="grid grid-cols-2 gap-2">
              {FILTER_OPTIONS.map((item) => {
                const active = config.filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateConfig({ filter: item.id })}
                    className={`rounded-md border px-3 py-2.5 text-left transition-[border-color,background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96] ${
                      active
                        ? "border-[#F7F7F5] bg-[#F7F7F5] text-[#141413]"
                        : "border-[#2E2E2B] bg-[#141413] text-[#D6D3CB] hover:border-[#4A4A44]"
                    }`}
                  >
                    <span className="block text-xs font-medium">{item.labelTh}</span>
                    <span
                      className={`mt-0.5 block text-[11px] leading-snug ${
                        active ? "text-[#4E4D49]" : "text-[#8E8B82]"
                      }`}
                    >
                      {item.descriptionTh}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <fieldset className="space-y-3 border-t border-[#2A2A27] pt-5">
            <legend className="sr-only">กรอบเทศกาล</legend>
            <h3 className="text-sm font-medium text-[#F7F7F5]" aria-hidden="true">กรอบเทศกาล</h3>
            <div className="grid grid-cols-2 gap-2">
              {[{ id: undefined, label: "กรอบเดิม", paper: "#F7F7F5", accent: "#66625B", mark: "" }, ...FESTIVAL_FRAMES].map((frame) => (
                <button
                  key={frame.id ?? "default"}
                  type="button"
                  aria-pressed={config.festivalFrame === frame.id}
                  onClick={() => onUpdateConfig({ festivalFrame: frame.id })}
                  className="flex min-h-11 items-center gap-2 rounded border border-[#48463F] px-2 text-left text-sm text-[#F7F7F5] aria-pressed:border-[#F3E2C1] aria-pressed:bg-[#332F28]"
                >
                  <span
                    aria-hidden="true"
                    className="grid h-8 w-7 shrink-0 place-items-center border text-sm"
                    style={{ background: frame.paper, color: frame.accent, borderColor: frame.accent }}
                  >
                    {frame.mark}
                  </span>
                  {frame.label}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Frame Paper & Timer */}
          <section className="space-y-3 border-t border-[#2A2A27] pt-5">
            {!config.festivalFrame && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#D6D3CB]">สีพื้นหลังกรอบรูป</span>
                <div className="inline-flex rounded-md border border-[#2E2E2B] bg-[#141413] p-0.5">
                  <button
                    type="button"
                    aria-pressed={config.paperTheme === "paper"}
                    onClick={() => onUpdateConfig({ paperTheme: "paper" })}
                    className={`rounded px-2.5 py-1 text-xs transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96] ${
                      config.paperTheme === "paper"
                        ? "bg-[#F7F7F5] font-medium text-[#141413]"
                        : "text-[#A39F96]"
                    }`}
                  >
                    กระดาษสว่าง
                  </button>
                  <button
                    type="button"
                    aria-pressed={config.paperTheme === "darkroom"}
                    onClick={() => onUpdateConfig({ paperTheme: "darkroom" })}
                    className={`rounded px-2.5 py-1 text-xs transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96] ${
                      config.paperTheme === "darkroom"
                        ? "bg-[#F7F7F5] font-medium text-[#141413]"
                        : "text-[#A39F96]"
                    }`}
                  >
                    ดำด้าน
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-sm text-[#D6D3CB]">เวลานับถอยหลัง</span>
              <div className="inline-flex rounded-md border border-[#2E2E2B] bg-[#141413] p-0.5">
                {[2, 3, 5].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    aria-pressed={config.countdownSec === sec}
                    onClick={() => onUpdateConfig({ countdownSec: sec })}
                    className={`rounded px-2.5 py-1 text-xs tabular-nums transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96] ${
                      config.countdownSec === sec
                        ? "bg-[#F7F7F5] font-medium text-[#141413]"
                        : "text-[#A39F96]"
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-[#D6D3CB]">โดเมนบน QR Code</span>
              <div className="inline-flex rounded-md border border-[#2E2E2B] bg-[#141413] p-0.5">
                <button
                  type="button"
                  aria-pressed={config.qrOriginMode === "auto"}
                  onClick={() => onUpdateConfig({ qrOriginMode: "auto" })}
                  className={`rounded px-2.5 py-1 text-xs transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96] ${
                    config.qrOriginMode === "auto"
                      ? "bg-[#F7F7F5] font-medium text-[#141413]"
                      : "text-[#A39F96]"
                  }`}
                >
                  ตามเว็บนี้
                </button>
                <button
                  type="button"
                  aria-pressed={config.qrOriginMode === "chakarin.pics"}
                  onClick={() => onUpdateConfig({ qrOriginMode: "chakarin.pics" })}
                  className={`rounded px-2.5 py-1 text-xs transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96] ${
                    config.qrOriginMode === "chakarin.pics"
                      ? "bg-[#F7F7F5] font-medium text-[#141413]"
                      : "text-[#A39F96]"
                  }`}
                >
                  chakarin.pics
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between pt-1 text-sm text-[#D6D3CB]">
              <span>บันทึกรูปลงเครื่องนี้ด้วยทุกครั้ง</span>
              <input
                type="checkbox"
                checked={config.autoSaveLocal}
                onChange={(e) => onUpdateConfig({ autoSaveLocal: e.target.checked })}
                className="h-6 w-6 accent-[#F7F7F5]"
              />
            </label>
          </section>

          {/* Recent Local Sessions */}
          <section className="space-y-3 border-t border-[#2A2A27] pt-5">
            {(() => {
              const failedUploadCount = recentSessions.filter(
                (item) => uploadStatusMap[item.code] === "failed"
              ).length;
              return (
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-medium text-[#F7F7F5]">
                      ภาพล่าสุดในเครื่อง
                    </h3>
                    {pendingUploadCount > 0 && (
                      <p className="text-xs tabular-nums text-[#F6C86E]">
                        รอส่งขึ้นเว็บ {pendingUploadCount} รายการ
                      </p>
                    )}
                    {failedUploadCount > 0 && (
                      <p className="text-xs tabular-nums text-[#FFB4AB]">
                        ส่งไม่สำเร็จ {failedUploadCount} รายการ
                      </p>
                    )}
                  </div>
                  {recentSessions.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearRecent}
                      className="inline-flex min-h-8 items-center gap-1 rounded px-2 text-xs text-[#A39F96] transition-[color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:text-[#F7F7F5] enabled:active:scale-[0.96]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>ล้างรายการ</span>
                    </button>
                  )}
                </div>
              );
            })()}

            {recentSessions.length === 0 ? (
              <p className="text-xs text-[#8E8B82]">
                ยังไม่มีภาพที่ถ่ายในเครื่องนี้
              </p>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {recentSessions.map((item) => {
                  const status = uploadStatusMap[item.code];
                  const canRetry = status === "offline" || status === "failed";
                  const statusBadge =
                    status === "offline"
                      ? { label: "รอส่ง", className: "bg-[#5A3E0A]/95 text-[#FFE5A3]" }
                      : status === "failed"
                      ? { label: "ไม่สำเร็จ", className: "bg-[#4A1717]/95 text-[#FFB4AB]" }
                      : status === "uploading"
                      ? { label: "กำลังส่ง", className: "bg-black/80 text-[#D6D3CB]" }
                      : null;

                  return (
                    <div
                      key={item.code}
                      data-upload-status={status ?? "unknown"}
                      className="space-y-1"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onOpenSession(item);
                          handleClose();
                        }}
                        className="group relative block aspect-[9/16] w-full overflow-hidden rounded border border-[#2E2E2B] bg-[#141413] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] enabled:active:scale-[0.96]"
                        title={`เปิดภาพรหัส ${item.code}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.thumbnailDataUrl || item.imageDataUrl}
                          alt={`ภาพรหัส ${item.code}`}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                        {statusBadge ? (
                          <span
                            className={`absolute top-1 left-1 right-1 truncate rounded-sm px-1 py-0.5 text-center text-[10px] font-medium leading-tight ${statusBadge.className}`}
                          >
                            {statusBadge.label}
                          </span>
                        ) : null}
                        <span className="absolute inset-x-0 bottom-0 truncate bg-black/70 px-1 py-0.5 text-center text-[10px] tabular-nums text-[#F7F7F5]">
                          {item.code}
                        </span>
                      </button>
                      {canRetry ? (
                        <button
                          type="button"
                          onClick={() => onRetryUpload(item)}
                          aria-label={`ลองส่งใหม่ ${item.code}`}
                          className="inline-flex min-h-7 w-full items-center justify-center gap-1 rounded border border-[#48463F] bg-[#141413] px-1 py-1 text-[10px] font-medium text-[#F7F7F5] transition-[border-color,background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-[#F7F7F5] hover:bg-[#262623] enabled:active:scale-[0.96]"
                        >
                          <RefreshCw className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                          <span>ลองส่งใหม่</span>
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </aside>
    </dialog>
  );
}
