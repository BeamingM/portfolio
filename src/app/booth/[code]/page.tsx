import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isValidBoothCode } from "@/utils/boothStore";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const base: Metadata = {
    referrer: "no-referrer",
    alternates: {
      canonical: null,
    },
    robots: { index: false, follow: false, nocache: true, noimageindex: true },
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
    description:
      "กำลังพาไปยังหน้ารับและบันทึกรูปภาพส่วนตัวจาก Chakarin Studio Booth ลิงก์นี้เก็บภาพไว้เป็นเวลา 7 วัน",
  };
}

export default async function BoothDeliveryRedirect({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  if (!isValidBoothCode(code)) notFound();
  redirect("/p/" + encodeURIComponent(code));
}
