"use client";

import { useMemo } from "react";
import { generateQrMatrix } from "@/utils/qrGenerator";

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
}

export default function QrCodeSvg({ value, size = 220, className = "" }: QrCodeSvgProps) {
  const matrix = useMemo(() => {
    try {
      return generateQrMatrix(value);
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix) {
    return null;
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
