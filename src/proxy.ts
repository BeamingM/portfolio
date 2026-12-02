import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function prefersMarkdown(acceptHeader: string | null): boolean {
  if (!acceptHeader) return false;
  const lower = acceptHeader.toLowerCase();
  if (!lower.includes("text/markdown")) return false;

  let mdQ = -1;
  let mdOrder = Number.POSITIVE_INFINITY;
  let htmlQ = -1;
  let htmlOrder = Number.POSITIVE_INFINITY;

  const ranges = lower.split(",");
  for (let i = 0; i < ranges.length; i++) {
    const parts = ranges[i].split(";").map((part) => part.trim());
    const mediaType = parts[0];
    if (mediaType !== "text/markdown" && mediaType !== "text/html") continue;

    let q = 1;
    for (let j = 1; j < parts.length; j++) {
      if (parts[j].startsWith("q=")) {
        const parsed = Number.parseFloat(parts[j].slice(2));
        if (!Number.isNaN(parsed)) {
          q = Math.max(0, Math.min(1, parsed));
        }
      }
    }

    if (mediaType === "text/markdown" && q > mdQ) {
      mdQ = q;
      mdOrder = i;
    } else if (mediaType === "text/html" && q > htmlQ) {
      htmlQ = q;
      htmlOrder = i;
    }
  }

  if (mdQ <= 0) return false;
  if (htmlQ < 0) return true;
  if (mdQ > htmlQ) return true;
  if (mdQ < htmlQ) return false;
  return mdOrder < htmlOrder;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname !== "/" && pathname !== "/about") {
    return NextResponse.next();
  }

  if (
    (request.method === "GET" || request.method === "HEAD") &&
    prefersMarkdown(request.headers.get("accept"))
  ) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = "/md";
    rewriteUrl.searchParams.set("path", pathname);
    const response = NextResponse.rewrite(rewriteUrl);
    response.headers.set("Vary", "Accept");
    return response;
  }

  const response = NextResponse.next();
  response.headers.set("Vary", "Accept");
  return response;
}

export const config = {
  matcher: ["/", "/about"],
};
