import type { Metadata } from "next";
import GuestPhotoClient from "./GuestPhotoClient";
import { getBoothSession } from "@/utils/boothStore";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "รับรูปภาพ — Chakarin Studio",
  description: "บันทึกรูปภาพ 9:16 สำหรับลง Story",
  referrer: "no-referrer",
  robots: {
    index: false,
    follow: false,
    noimageindex: true,
  },
};

export default async function GuestPhotoPage(context: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await context.params;
  const cleanCode = (code || "").trim().toLowerCase();
  const initialSession = /^(?:[a-z0-9]{4,8}|[a-f0-9]{32}(?:[a-f0-9]{32})?)$/.test(cleanCode)
    ? await getBoothSession(cleanCode)
    : null;

  return <GuestPhotoClient code={cleanCode} initialSession={initialSession} />;
}
