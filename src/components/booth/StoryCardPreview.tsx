"use client";

import { useEffect, useState } from "react";

interface StoryCardPreviewProps {
  imageDataUrl: string;
  boomerangFrames?: string[];
  alt: string;
  className?: string;
}

export default function StoryCardPreview({
  imageDataUrl,
  boomerangFrames,
  alt,
  className = "",
}: StoryCardPreviewProps) {
  const frames = boomerangFrames && boomerangFrames.length > 1 ? boomerangFrames : null;
  const [frameIdx, setFrameIdx] = useState(0);

  useEffect(() => {
    if (!frames) return;
    // Ping-pong sequence: 0..n-1..1
    const seq: number[] = [];
    for (let i = 0; i < frames.length; i++) seq.push(i);
    for (let i = frames.length - 2; i >= 1; i--) seq.push(i);

    let step = 0;
    const timer = window.setInterval(() => {
      step = (step + 1) % seq.length;
      setFrameIdx(seq[step]);
    }, 150);

    return () => window.clearInterval(timer);
  }, [frames]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-sm shadow-[0_14px_38px_-12px_rgba(0,0,0,0.28)] ${className}`}
    >
      {frames ? (
        frames.map((src, idx) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={idx}
            src={src}
            alt={idx === 0 ? alt : ""}
            aria-hidden={idx !== frameIdx}
            className={idx === 0 ? "block h-auto w-full" : "absolute inset-0 h-full w-full object-contain"}
            style={{ opacity: idx === frameIdx ? 1 : 0 }}
          />
        ))
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageDataUrl}
          alt={alt}
          className="block h-auto w-full"
        />
      )}
    </div>
  );
}
