import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Photo Booth — Chakarin Studio",
  description: "9:16 editorial photo booth kiosk for events.",
  manifest: "/studio-booth.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Studio Booth",
    statusBarStyle: "black",
  },
  icons: {
    icon: "/brand/studio-booth-192.png",
    apple: "/brand/studio-booth-180.png",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function BoothLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
