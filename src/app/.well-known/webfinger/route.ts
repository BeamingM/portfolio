import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const resource = searchParams.get("resource") ?? "acct:hello@chakarin.pics";

  return NextResponse.json(
    {
      subject: resource,
      aliases: [
        "https://chakarin.pics",
        "https://bsky.app/profile/chakarin.pics",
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
          rel: "self",
          type: "application/activity+json",
          href: "https://bsky.app/profile/chakarin.pics",
        },
      ],
    },
    {
      headers: {
        "Content-Type": "application/jrd+json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
}
