import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isValidBoothCode } from "@/utils/boothStore";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  referrer: "no-referrer",
  robots: { index: false, follow: false, nocache: true, noimageindex: true },
};

export default async function BoothDeliveryRedirect({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  if (!isValidBoothCode(code)) notFound();
  redirect("/p/" + encodeURIComponent(code));
}
