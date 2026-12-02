import type { Metadata } from "next";
import NowClient from "./NowClient";
import { nowConfig, type NowItem } from "@/config/now";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Now — Chakarin Limudom (จักริน ลิ้มป์อุดม) · Photographer based in Bangkok",
  description:
    "What Chakarin Limudom is currently working on, watching, listening to, and following in Bangkok.",
  openGraph: {
    title: "Now — Chakarin Limudom · Bangkok",
    description:
      "What Chakarin Limudom is currently working on, watching, listening to, and following.",
    url: "https://chakarin.pics/now",
    images: ["https://chakarin.pics/og-image.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Now — Chakarin Limudom · Bangkok",
    description:
      "What Chakarin Limudom is currently working on, watching, listening to, and following.",
    site: "@beamingmotion",
    creator: "@beamingmotion",
    images: ["https://chakarin.pics/og-image.png"],
  },
  alternates: {
    canonical: "https://chakarin.pics/now",
  },
};

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function formatStarRating(raw: string): string | undefined {
  const num = Number(raw.trim());
  if (Number.isNaN(num) || num <= 0) return undefined;
  const full = Math.floor(num);
  const half = num - full >= 0.5 ? "½" : "";
  return "★".repeat(full) + half;
}

async function getLetterboxdRecent(username: string): Promise<NowItem[]> {
  if (!username.trim()) return [];
  try {
    const res = await fetch(`https://letterboxd.com/${encodeURIComponent(username.trim())}/rss/`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items: NowItem[] = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match: RegExpExecArray | null;
    while ((match = itemRegex.exec(xml)) !== null && items.length < 4) {
      const block = match[1];
      const filmTitleMatch = block.match(/<letterboxd:filmTitle>([\s\S]*?)<\/letterboxd:filmTitle>/);
      const filmYearMatch = block.match(/<letterboxd:filmYear>([\s\S]*?)<\/letterboxd:filmYear>/);
      const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
      const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
      const dateMatch = block.match(/<letterboxd:watchedDate>([\s\S]*?)<\/letterboxd:watchedDate>/);
      const ratingMatch = block.match(/<letterboxd:memberRating>([\s\S]*?)<\/letterboxd:memberRating>/);
      const rawTitle = filmTitleMatch?.[1] ?? titleMatch?.[1]?.replace(/,\s*\d{4}.*$/, "");
      if (rawTitle) {
        const metaParts = [
          filmYearMatch ? filmYearMatch[1].trim() : null,
          dateMatch ? `Watched ${dateMatch[1].trim()}` : null,
        ].filter(Boolean);
        items.push({
          label: decodeXmlEntities(rawTitle.trim()),
          detail: metaParts.length > 0 ? metaParts.join(" · ") : undefined,
          href: linkMatch ? linkMatch[1].trim() : undefined,
          rating: ratingMatch ? formatStarRating(ratingMatch[1]) : undefined,
        });
      }
    }
    return items;
  } catch {
    return [];
  }
}

export default async function NowPage() {
  const letterboxdItems = await getLetterboxdRecent(nowConfig.letterboxdUsername);
  const watchingItems =
    letterboxdItems.length > 0 ? letterboxdItems : nowConfig.watchingFallback;

  return <NowClient watchingItems={watchingItems} />;
}
