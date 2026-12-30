import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const STRICT_QVALUE_REGEX = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/;

function parseQValue(params: string[]): number {
  for (let j = 1; j < params.length; j++) {
    const param = params[j];
    const eqIdx = param.indexOf("=");
    if (eqIdx === -1) continue;
    const key = param.slice(0, eqIdx).trim().toLowerCase();
    if (key !== "q") continue;
    const raw = param.slice(eqIdx + 1).trim();
    if (!STRICT_QVALUE_REGEX.test(raw)) return 0;
    return Number.parseFloat(raw);
  }
  return 1;
}

function prefersMarkdown(acceptHeader: string | null): boolean {
  if (!acceptHeader) return false;
  const lower = acceptHeader.toLowerCase();

  let mdQ = -1;
  let mdOrder = Number.POSITIVE_INFINITY;
  let htmlQ = -1;
  let htmlOrder = Number.POSITIVE_INFINITY;
  let textWildQ = -1;
  let textWildOrder = Number.POSITIVE_INFINITY;
  let anyWildQ = -1;
  let anyWildOrder = Number.POSITIVE_INFINITY;

  const ranges = lower.split(",");
  for (let i = 0; i < ranges.length; i++) {
    const parts = ranges[i].split(";").map((part) => part.trim());
    const mediaType = parts[0];
    if (
      mediaType !== "text/markdown" &&
      mediaType !== "text/html" &&
      mediaType !== "text/*" &&
      mediaType !== "*/*"
    ) {
      continue;
    }

    const q = parseQValue(parts);
    if (mediaType === "text/markdown") {
      if (q > mdQ || (q === mdQ && i < mdOrder)) {
        mdQ = q;
        mdOrder = i;
      }
    } else if (mediaType === "text/html") {
      if (q > htmlQ || (q === htmlQ && i < htmlOrder)) {
        htmlQ = q;
        htmlOrder = i;
      }
    } else if (mediaType === "text/*") {
      if (q > textWildQ || (q === textWildQ && i < textWildOrder)) {
        textWildQ = q;
        textWildOrder = i;
      }
    } else if (mediaType === "*/*") {
      if (q > anyWildQ || (q === anyWildQ && i < anyWildOrder)) {
        anyWildQ = q;
        anyWildOrder = i;
      }
    }
  }

  // Only negotiate Markdown when text/markdown is explicitly listed.
  if (mdQ <= 0) return false;

  const htmlEffectiveQ =
    htmlQ >= 0 ? htmlQ : textWildQ >= 0 ? textWildQ : anyWildQ >= 0 ? anyWildQ : 0;
  const htmlSpecificity = htmlQ >= 0 ? 3 : textWildQ >= 0 ? 2 : anyWildQ >= 0 ? 1 : 0;
  const htmlEffectiveOrder =
    htmlQ >= 0 ? htmlOrder : textWildQ >= 0 ? textWildOrder : anyWildOrder;

  if (mdQ > htmlEffectiveQ) return true;
  if (mdQ < htmlEffectiveQ) return false;
  if (3 > htmlSpecificity) return true;
  return mdOrder < htmlEffectiveOrder;
}

const MARKDOWN_PATHS = new Set(["/", "/about", "/now"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!MARKDOWN_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  if (
    (request.method === "GET" || request.method === "HEAD") &&
    prefersMarkdown(request.headers.get("accept"))
  ) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-md-path", pathname);
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = "/md";
    rewriteUrl.searchParams.set("path", pathname);
    const response = NextResponse.rewrite(rewriteUrl, {
      request: {
        headers: requestHeaders,
      },
    });
    response.headers.set("Vary", "Accept");
    return response;
  }

  const response = NextResponse.next();
  response.headers.set("Vary", "Accept");
  return response;
}

export const config = {
  matcher: ["/", "/about", "/now"],
};
