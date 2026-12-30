import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GuestPhotoClient from "./GuestPhotoClient";
import { getBoothSession, isValidBoothCode } from "@/utils/boothStore";

export const dynamic = "force-dynamic";

export async function generateMetadata(context: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await context.params;
  const base: Metadata = {
    referrer: "no-referrer",
    robots: {
      index: false,
      follow: false,
      nocache: true,
      noimageindex: true,
    },
  };
  if (!isValidBoothCode(code)) {
    return {
      ...base,
      title: "404 · ไม่พบหน้าที่ต้องการ — CHAKARIN L.",
      description: "ไม่พบรหัสภาพนี้ในระบบ Studio Booth",
    };
  }
  return {
    ...base,
    title: "รับรูปภาพ — Chakarin Studio",
    description: "บันทึกรูปภาพจาก Studio Booth",
  };
}

export default async function GuestPhotoPage(context: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await context.params;
  if (!isValidBoothCode(code)) notFound();

  const initialSession = await getBoothSession(code).catch(() => null);
  return <GuestPhotoClient code={code} initialSession={initialSession} />;
}
