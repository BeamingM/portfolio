import type { Metadata } from "next";
import NotFoundClient from "@/components/NotFoundClient";

export const metadata: Metadata = {
  title: "404 · Frame Not Found — CHAKARIN L.",
  description: "The requested photograph or exhibition wing was not found in the chakarin.pics archive.",
  alternates: {
    canonical: null,
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default function NotFound() {
  return <NotFoundClient />;
}
