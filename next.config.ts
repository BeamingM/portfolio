import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  allowedDevOrigins: [
    "localhost:3000",
    "192.168.1.193",
    "192.168.1.193:3000",
    "0.0.0.0:3000",
  ],
  async redirects() {
    return [
      {
        source: "/ig",
        destination: "https://www.instagram.com/beamingmotion",
        permanent: false,
      },
      {
        source: "/cv",
        destination: "/resume.pdf",
        permanent: false,
      },
      {
        source: "/bsky",
        destination: "https://bsky.app/profile/chakarin.pics",
        permanent: false,
      },
    ];
  },
  async headers() {
    const isProd = process.env.NODE_ENV === "production";
    const scriptSrc = isProd
      ? "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com https://www.instagram.com"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://va.vercel-scripts.com https://www.instagram.com";
    const upgradeDirective = isProd ? " upgrade-insecure-requests;" : "";
    const csp =
      [
        "default-src 'self'",
        scriptSrc,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https:",
        "font-src 'self' data:",
        "connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com",
        "frame-src 'self' https://www.instagram.com https://instagram.com",
        "frame-ancestors 'self'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join("; ") +
      ";" +
      upgradeDirective;

    const privateBoothHeaders = [
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, noimageindex" },
      { key: "Cache-Control", value: "private, no-store" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ];

    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: csp,
          },
        ],
      },
      {
        source: "/",
        headers: [{ key: "Vary", value: "Accept" }],
      },
      {
        source: "/about",
        headers: [{ key: "Vary", value: "Accept" }],
      },
      {
        source: "/now",
        headers: [{ key: "Vary", value: "Accept" }],
      },
      {
        source: "/booth",
        headers: [
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
          ...privateBoothHeaders,
        ],
      },
      {
        source: "/booth/:code",
        headers: privateBoothHeaders,
      },
      {
        source: "/p/:code",
        headers: privateBoothHeaders,
      },
      {
        source: "/api/booth",
        headers: privateBoothHeaders,
      },
      {
        source: "/api/booth/:code",
        headers: privateBoothHeaders,
      },
      {
        source: "/.well-known/openpgpkey/(.*)",
        headers: [
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
