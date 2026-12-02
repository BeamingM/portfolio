import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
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
    ];
  },
};

export default nextConfig;
