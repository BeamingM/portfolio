import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GuestPhotoClient from "./GuestPhotoClient";
import { getBoothSession, isValidBoothCode } from "@/utils/boothStore";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "รับรูปภาพ — Chakarin Studio",
  description: "บันทึกรูปภาพจาก Studio Booth",
  referrer: "no-referrer",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    noimageindex: true,
  },
};

export default async function GuestPhotoPage(context: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await context.params;
  if (!isValidBoothCode(code)) notFound();

  const initialSession = await getBoothSession(code).catch(() => null);
  return <GuestPhotoClient code={code} initialSession={initialSession} />;
}
