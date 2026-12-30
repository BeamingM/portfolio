import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GuestPhotoClient from "./GuestPhotoClient";
import { isValidBoothCode } from "@/utils/boothStore";

export const dynamic = "force-dynamic";

export async function generateMetadata(context: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await context.params;
  const base: Metadata = {
    referrer: "no-referrer",
    alternates: {
      canonical: null,
    },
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
      description:
        "ไม่พบรหัสภาพนี้ในระบบ Chakarin Studio Booth กรุณาตรวจสอบลิงก์หรือสแกนคิวอาร์โค้ดใหม่อีกครั้ง",
    };
  }
  return {
    ...base,
    title: "รับรูปภาพ — Chakarin Studio",
    description:
      "เปิดรับและบันทึกรูปภาพความทรงจำจาก Chakarin Studio Booth ลิงก์ส่วนตัวนี้จะเก็บภาพไว้เป็นเวลา 7 วัน",
  };
}

export default async function GuestPhotoPage(context: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await context.params;
  if (!isValidBoothCode(code)) notFound();

  return <GuestPhotoClient code={code} initialSession={null} />;
}
