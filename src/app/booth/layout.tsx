import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Photo Booth — Chakarin Studio",
  description: "9:16 editorial photo booth kiosk for events.",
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
