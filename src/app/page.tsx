import { randomInt } from "node:crypto";
import type { Metadata } from "next";
import { connection } from "next/server";
import HomeClient from "./HomeClient";
import { galleryItems } from "@/config/gallery";

const DEFAULT_TITLE = "CHAKARIN L. — Photographer based in Bangkok";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ photo?: string }>;
}): Promise<Metadata> {
  const { photo } = await searchParams;
  if (!photo) {
    return { title: DEFAULT_TITLE };
  }

  const item = galleryItems.find((entry) => entry.id === photo);
  if (!item) {
    return { title: DEFAULT_TITLE };
  }

  const ogUrl = `/api/og?photo=${encodeURIComponent(item.id)}`;
  const title = `${item.series} — CHAKARIN L.`;
  const description = `${item.series} · ${item.specs.location}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: ogUrl, width: 1200, height: 630, alt: description }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogUrl],
    },
  };
}

export default async function Page() {
  await connection();
  const collageSeed = randomInt(0x100000000);
  return <HomeClient collageSeed={collageSeed} />;
}
