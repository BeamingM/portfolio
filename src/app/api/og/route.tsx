import { ImageResponse } from "next/og";
import { galleryItems } from "@/config/gallery";

const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
};

const ALLOWED_ORIGINS = new Set([
  "https://chakarin.pics",
  "https://www.chakarin.pics",
]);

function resolveSafeOrigin(requestUrl: string): string {
  try {
    const parsed = new URL(requestUrl);
    if (ALLOWED_ORIGINS.has(parsed.origin)) {
      return parsed.origin;
    }
    if (
      process.env.NODE_ENV !== "production" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return parsed.origin;
    }
  } catch {
    // Fallback to canonical origin
  }
  return "https://chakarin.pics";
}

function renderDefaultCard(): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#F8F8F6",
          color: "#111110",
          padding: "72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 22, letterSpacing: "0.18em", opacity: 0.6 }}>
          CHAKARIN L.
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ fontSize: 64, fontWeight: 600, letterSpacing: "-0.02em" }}>
            Chakarin Limudom
          </div>
          <div style={{ fontSize: 30, opacity: 0.7 }}>
            Photographer based in Bangkok
          </div>
        </div>
        <div style={{ fontSize: 22, opacity: 0.5 }}>chakarin.pics</div>
      </div>
    ),
    { width: 1200, height: 630, headers: CACHE_HEADERS }
  );
}

async function fetchPhotoDataUrl(imageUrl: string): Promise<string | null> {
  try {
    const res = await fetch(imageUrl, {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    if (!contentType || !contentType.startsWith("image/")) return null;
    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0) return null;
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    return `data:${contentType};base64,${base64}`;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const photoId = searchParams.get("photo");
  const photo = photoId
    ? galleryItems.find((item) => item.id === photoId)
    : undefined;

  if (!photo) {
    return renderDefaultCard();
  }

  const origin = resolveSafeOrigin(request.url);
  const imageUrl = `${origin}${photo.src}`;
  const photoDataUrl = await fetchPhotoDataUrl(imageUrl);

  if (!photoDataUrl) {
    return renderDefaultCard();
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: "#F8F8F6",
          color: "#111110",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: "660px",
            height: "630px",
            display: "flex",
            padding: "36px",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders this element directly into the share image. */}
          <img
            src={photoDataUrl}
            alt=""
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        </div>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 56px 56px 20px",
          }}
        >
          <div style={{ fontSize: 20, letterSpacing: "0.18em", opacity: 0.55 }}>
            CHAKARIN L.
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div
              style={{
                fontSize: 40,
                fontWeight: 600,
                lineHeight: 1.15,
                letterSpacing: "-0.02em",
              }}
            >
              {photo.series}
            </div>
            <div style={{ fontSize: 24, opacity: 0.68 }}>
              {photo.specs.location}
            </div>
          </div>
          <div style={{ fontSize: 20, opacity: 0.5 }}>chakarin.pics</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: CACHE_HEADERS }
  );
}
