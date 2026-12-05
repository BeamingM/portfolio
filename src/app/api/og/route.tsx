import { ImageResponse } from "next/og";
import { galleryItems } from "@/config/gallery";

export const runtime = "edge";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const photoId = searchParams.get("photo");
  const photo = photoId
    ? galleryItems.find((item) => item.id === photoId)
    : undefined;

  if (!photo) {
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
      { width: 1200, height: 630 }
    );
  }

  const imageUrl = `https://chakarin.pics${photo.src}`;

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
            src={imageUrl}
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
    { width: 1200, height: 630 }
  );
}
