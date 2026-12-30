import { NextRequest, NextResponse } from "next/server";
import { galleryItems, gallerySections, siteProfile } from "@/config/gallery";
import { nowConfig } from "@/config/now";

const BASE_URL = "https://chakarin.pics";
const VALID_SECTIONS = new Set(["personal", "tu-photo", "psctu"]);

function lowerFirst(text: string): string {
  return text ? text[0].toLowerCase() + text.slice(1) : text;
}

function sanitizePathForMarkdown(rawPath: string): string {
  return rawPath.replace(/[\x00-\x1f\x7f`<>[\]()]/g, "").slice(0, 120) || "/";
}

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

> Official photography portfolio of **Chakarin Limudom (จักริน ลิ้มป์อุดม)** (${siteProfile.name} / ${siteProfile.alias}), ${lowerFirst(siteProfile.role)}, Thailand.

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
- [Now](${BASE_URL}/now)
- [Agent Instructions (llms.txt)](${BASE_URL}/llms.txt)
- [XML Sitemap](${BASE_URL}/sitemap.xml)

## Social & Inquiries

- Instagram: ${siteProfile.contact.instagramUrl}
- X (Twitter): ${siteProfile.contact.twitter}
- GitHub: ${siteProfile.contact.github}
- Direct Inquiries: Visit [chakarin.pics/about](${BASE_URL}/about) to reveal the direct contact channel.

---

© 2026 Chakarin Limudom. All rights reserved.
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
- **Now**: [chakarin.pics/now](${BASE_URL}/now)
- **Instagram**: ${siteProfile.contact.instagramUrl}
- **X (Twitter)**: ${siteProfile.contact.twitter}
- **GitHub**: ${siteProfile.contact.github}
- **Resume**: [View Resume](${BASE_URL}/resume.pdf)

---

© 2026 Chakarin Limudom. All rights reserved.
`;
}

function buildNowMarkdown(): string {
  const workingOnLines = nowConfig.workingOn
    .map((item) => {
      const tag = item.tag ? ` [${item.tag}]` : "";
      const detail = item.detail ? ` — ${item.detail}` : "";
      return `- **${item.label}**${tag}${detail}`;
    })
    .join("\n");

  const trackLines = nowConfig.rotationTracks
    .map((track) => `- **${track.title}** — ${track.artist} (${track.mood})`)
    .join("\n");

  const followingLines = nowConfig.following
    .map((item) => {
      const tag = item.tag ? ` [${item.tag}]` : "";
      const detail = item.detail ? ` — ${item.detail}` : "";
      return `- **${item.label}**${tag}${detail}`;
    })
    .join("\n");

  return `# Now — Chakarin Limudom (จักริน ลิ้มป์อุดม)

> What ${siteProfile.name} is currently working on, watching, listening to, and following in ${nowConfig.location}.

- **Updated**: ${nowConfig.updatedAt}
- **Location**: ${nowConfig.location}
- **Canonical URL**: ${BASE_URL}/now

## Working On

${workingOnLines}

## Watching

Recent films are synced dynamically on [${BASE_URL}/now](${BASE_URL}/now) from Letterboxd (\`${nowConfig.letterboxdUsername}\`).

## On Rotation

${trackLines}

## Following

${followingLines}

## Navigation & Machine-Readable Endpoints

- [Portfolio Archive](${BASE_URL}/)
- [About & Contact](${BASE_URL}/about)
- [Now](${BASE_URL}/now)
- [Agent Instructions (llms.txt)](${BASE_URL}/llms.txt)

---

© 2026 Chakarin Limudom. All rights reserved.
`;
}

export function GET(request: NextRequest) {
  const pathParam =
    request.headers.get("x-md-path") ||
    request.nextUrl.searchParams.get("path") ||
    "/";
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
  } else if (normalizedPath === "/now") {
    markdown = buildNowMarkdown();
  } else {
    status = 404;
    const safePath = sanitizePathForMarkdown(normalizedPath);
    markdown = `# 404 — Markdown View Not Available

No Markdown representation exists for \`${safePath}\`.

Available Markdown-negotiated pages:
- [Portfolio Archive](${BASE_URL}/)
- [About & Contact](${BASE_URL}/about)
- [Now](${BASE_URL}/now)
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
