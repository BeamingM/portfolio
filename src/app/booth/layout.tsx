import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Photo Booth — Chakarin Studio",
  description:
    "9:16 editorial photo booth kiosk for events, instant QR delivery, and studio frames by Chakarin Studio.",
  manifest: "/studio-booth.webmanifest",
  alternates: {
    canonical: "https://chakarin.pics/booth",
  },
  appleWebApp: {
    capable: true,
    title: "Studio Booth",
    statusBarStyle: "black",
  },
  icons: {
    icon: "/icon.png",
    apple: "/brand/studio-booth-pizza-180.png",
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
