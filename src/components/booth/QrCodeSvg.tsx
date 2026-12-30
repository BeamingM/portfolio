"use client";

import { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { generateQrMatrix } from "@/utils/qrGenerator";

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
}

export default function QrCodeSvg({ value, size = 220, className = "" }: QrCodeSvgProps) {
  const [copied, setCopied] = useState(false);

  const matrix = useMemo(() => {
    try {
      return generateQrMatrix(value);
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix) {
    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        // Leave link visible for manual selection
      }
    };

    return (
      <div
        role="alert"
        className={`flex flex-col items-center justify-center gap-2 rounded border border-[#DDD8CE] bg-[#F7F7F5] p-4 text-center text-[#161615] ${className}`}
        style={{ width: size, minHeight: size }}
      >
        <p className="text-xs font-medium">สร้างคิวอาร์โค้ดไม่สำเร็จ</p>
        <p className="w-full break-all font-mono text-[10px] leading-snug text-[#4E4D49] select-all">
          {value}
        </p>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded bg-[#161615] px-3 py-1.5 text-[11px] font-medium text-[#F7F7F5]"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3" aria-hidden="true" />
              <span>คัดลอกแล้ว</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" aria-hidden="true" />
              <span>คัดลอกลิงก์</span>
            </>
          )}
        </button>
      </div>
    );
  }

  const quietZone = 4;
  const count = matrix.length;
  const viewSize = count + quietZone * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      role="img"
      aria-label={`QR code for ${value}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={viewSize} height={viewSize} fill="#FFFFFF" />
      {matrix.map((row, r) =>
        row.map((isDark, c) =>
          isDark ? (
            <rect
              key={`${r}-${c}`}
              x={c + quietZone}
              y={r + quietZone}
              width={1}
              height={1}
              fill="#161615"
            />
          ) : null
        )
      )}
    </svg>
  );
}
