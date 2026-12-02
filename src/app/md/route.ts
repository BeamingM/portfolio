import { NextRequest, NextResponse } from "next/server";
import { galleryItems, gallerySections, siteProfile } from "@/config/gallery";

const BASE_URL = "https://chakarin.pics";
const VALID_SECTIONS = new Set(["personal", "tu-photo", "psctu"]);

function buildHomeMarkdown(sectionParam: string | null): string {
  const activeSection =
    sectionParam && VALID_SECTIONS.has(sectionParam) ? sectionParam : "all";

  const chapters = gallerySections
    .filter((section) => section.id !== "all")
    .map((section) => {
      const count = galleryItems.filter(
        (item) => item.sectionId === section.id
      ).length;
      return `- **${section.title}** (${count} frames) — ${section.description} ([View Chapter](${BASE_URL}/?section=${section.id}))`;
    })
    .join("\n");

  const itemsForHighlight =
    activeSection === "all"
      ? galleryItems.filter((item) => item.featured)
      : galleryItems.filter((item) => item.sectionId === activeSection);

  const highlightHeading =
    activeSection === "all"
      ? "## Selected Featured Frames"
      : `## Chapter Frames (${activeSection.toUpperCase()})`;

  const highlightLines = itemsForHighlight
    .map((item) => {
      const titleTh = item.titleTh ? ` / ${item.titleTh}` : "";
      const date = item.specs.shootDate || String(item.specs.year);
      return `- **${item.title}${titleTh}** — ${item.subtitle} (${item.series} · ${item.specs.location} · ${item.specs.aperture}, ${item.specs.shutter}, ISO ${item.specs.iso} · ${date}) — [Image](${BASE_URL}${item.src})`;
    })
    .join("\n");

  return `# ${siteProfile.name} — ${siteProfile.role}

> Official photography portfolio of **Chakarin Limudom (จักริน ลิ้มป์อุดม)** (${siteProfile.name} / ${siteProfile.alias}), ${siteProfile.role.toLowerCase()}, Thailand.

- **Location**: ${siteProfile.location}
- **Catalog Size**: ${galleryItems.length} curated photographs across 3 chapters
- **Canonical URL**: ${BASE_URL}/

## Artist Note

- **EN**: ${siteProfile.bio.en}
- **TH**: ${siteProfile.bio.th}

## Archive Chapters

${chapters}

${highlightHeading}

${highlightLines}

## Navigation & Machine-Readable Endpoints

- [Portfolio Archive](${BASE_URL}/)
- [About & Contact](${BASE_URL}/about)
- [Agent Instructions (llms.txt)](${BASE_URL}/llms.txt)
- [XML Sitemap](${BASE_URL}/sitemap.xml)

## Social & Inquiries

- Instagram: ${siteProfile.contact.instagramUrl}
- X (Twitter): ${siteProfile.contact.twitter}
- GitHub: ${siteProfile.contact.github}
- Direct Inquiries: Visit [chakarin.pics/about](${BASE_URL}/about) to reveal the direct contact channel.

---

© 2026 CHAKARIN L. All Rights Reserved.
`;
}

function buildAboutMarkdown(): string {
  return `# About — จักริน ลิ้มป์อุดม (Chakarin Limudom)

> **CHAKARIN L.** · ${siteProfile.alias} · ${siteProfile.role}

- **Thai Name**: จักริน ลิ้มป์อุดม
- **English Name**: Chakarin Limudom
- **Location**: ${siteProfile.location}
- **Canonical URL**: ${BASE_URL}/about

## Biography (ภาษาไทย)

เริ่มถ่ายรูปเพราะชอบจังหวะเผลอๆ เวลาคนกำลังใช้ชีวิตมากกว่าให้มายืนนับหนึ่งสองสามแล้วเก๊กใส่กล้อง ส่วนตัวแล้ว การกดชัตเตอร์ก็แค่วิธีเก็บโมเมนต์ธรรมดาๆ ที่ผ่านมาแล้วก็ผ่านไป ส่วนเวลาที่เหลือก็หมดไปกับการเดินดูนู่นดูนี่เรื่อยเปื่อย แล้วพยายามทำตัวให้กลมกลืนที่สุดเวลาถือกล้อง :)

โฟกัสหลักอยู่ที่แสงเงา จังหวะชีวิตประจำวัน และผู้คนรอบตัว

## Biography (English)

I started taking photos because I like catching people as they actually live, not counting to three while they pose for the lens. Pressing the shutter is just how I hold on to ordinary instants before they pass. Most of the time I am wandering around, watching, and trying to blend in while holding a camera :)

Most frames focus on available light, unscripted street scenes, and people going about their day.

## Photo Series (${galleryItems.length} Curated Frames)

The archive groups into three chapters by place:
- **[PERSONAL PROJECTS](${BASE_URL}/?section=personal)** — Personal photographs along the Southern Railway line, Phetchaburi, Khao Tao Reservoir, Hua Hin, and Bangkok.
- **[TU PHOTO](${BASE_URL}/?section=tu-photo)** — Documentary work from Suan Phueng and the 50th Anniversary of October 6 at Thammasat Tha Prachan.
- **[PSC.TU](${BASE_URL}/?section=psctu)** — Student gatherings, evening forums, and live music stages at Thammasat Rangsit.

## Direct Inquiries & Channels

- **Direct Contact**: Available via the interactive email reveal button on [https://chakarin.pics/about](${BASE_URL}/about) for assignments, projects, and licensing inquiries.
- **Instagram**: ${siteProfile.contact.instagramUrl}
- **X (Twitter)**: ${siteProfile.contact.twitter}
- **GitHub**: ${siteProfile.contact.github}
- **Resume**: [View Resume](${BASE_URL}/resume.pdf)

---

© 2026 CHAKARIN L. All Rights Reserved.
`;
}

export function GET(request: NextRequest) {
  const pathParam = request.nextUrl.searchParams.get("path") || "/";
  const normalizedPath =
    pathParam.length > 1 && pathParam.endsWith("/")
      ? pathParam.slice(0, -1)
      : pathParam;

  let markdown: string;
  let status = 200;

  if (normalizedPath === "/") {
    markdown = buildHomeMarkdown(request.nextUrl.searchParams.get("section"));
  } else if (normalizedPath === "/about") {
    markdown = buildAboutMarkdown();
  } else {
    status = 404;
    markdown = `# 404 — Markdown View Not Available

No Markdown representation exists for \`${normalizedPath}\`.

Available Markdown-negotiated pages:
- [Portfolio Archive](${BASE_URL}/)
- [About & Contact](${BASE_URL}/about)
- [Agent Instructions (llms.txt)](${BASE_URL}/llms.txt)
`;
  }

  return new NextResponse(markdown, {
    status,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "Cache-Control":
        status === 200
          ? "public, s-maxage=3600, stale-while-revalidate=86400"
          : "no-store",
    },
  });
}
