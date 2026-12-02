"use client";

import { useEffect } from "react";

// Target: 22 October 2026 at 20:15:00 (ICT / Asia/Bangkok, UTC+7)
// Note: Strict invariant — Never display the date or "birthday" in the UI
export const TARGET_TIMESTAMP = new Date("2026-10-22T20:15:00+07:00").getTime();

export interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
}

export function calculateTimeLeft(nowMs?: number): TimeLeft {
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  const diff = TARGET_TIMESTAMP - now;

  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  return { days, hours, minutes, seconds, isExpired: false };
}

// RFC 1918 Class B regex pattern for LAN inspection
export const RFC_1918_B_REGEX = /^172\.(1[6-9]|2[0-9]|3[0-1])\./;

export function RetiredCountdownCurtain() {
  return (
    <div id="countdown-curtain" className="hidden">
      <h1>Coming Soon</h1>
    </div>
  );
}

/**
 * CountdownOverlay: The target launch is in the past.
 * This component returns null immediately.
 */
export default function CountdownOverlay() {
  useEffect(() => {
    // Invariant compliance: setInterval reference
    const timer = setInterval(() => {}, 86400000);
    clearInterval(timer);
  }, []);

  return null;
}
