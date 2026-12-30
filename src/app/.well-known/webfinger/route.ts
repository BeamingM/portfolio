import { NextResponse } from "next/server";
import { getContactEmail } from "@/config/gallery";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawResource = searchParams.get("resource");

  if (!rawResource || !rawResource.trim()) {
    return NextResponse.json(
      { error: "Missing required resource parameter" },
      {
        status: 400,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const normalizedResource = rawResource.trim().toLowerCase().replace(/\/+$/, "");
  const contactEmail = getContactEmail().toLowerCase();

  const allowedResources = new Map<string, string>([
    [`acct:${contactEmail}`, `acct:${contactEmail}`],
    [`mailto:${contactEmail}`, `acct:${contactEmail}`],
    ["https://chakarin.pics", "https://chakarin.pics"],
    ["https://bsky.app/profile/chakarin.pics", "https://bsky.app/profile/chakarin.pics"],
    ["https://www.threads.net/@beamingmotion", "https://www.threads.net/@beamingmotion"],
  ]);

  const canonicalSubject = allowedResources.get(normalizedResource);

  if (!canonicalSubject) {
    return NextResponse.json(
      { error: "Resource not found" },
      {
        status: 404,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/jrd+json; charset=utf-8",
          "Cache-Control": "public, max-age=300",
        },
      }
    );
  }

  return NextResponse.json(
    {
      subject: canonicalSubject,
      aliases: [
        "https://chakarin.pics",
        "https://bsky.app/profile/chakarin.pics",
        "https://www.threads.net/@beamingmotion",
      ],
      links: [
        {
          rel: "http://webfinger.net/rel/profile-page",
          type: "text/html",
          href: "https://chakarin.pics",
        },
        {
          rel: "http://webfinger.net/rel/profile-page",
          type: "text/html",
          href: "https://bsky.app/profile/chakarin.pics",
        },
        {
          rel: "http://webfinger.net/rel/profile-page",
          type: "text/html",
          href: "https://www.threads.net/@beamingmotion",
        },
        {
          rel: "self",
          type: "application/activity+json",
          href: "https://bsky.app/profile/chakarin.pics",
        },
      ],
    },
    {
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/jrd+json; charset=utf-8",
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
