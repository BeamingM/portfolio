import type { Metadata } from "next";
import Script from "next/script";
import {
  Anuphan,
  Instrument_Serif,
  JetBrains_Mono,
  Schibsted_Grotesk,
} from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";
import { ThemeProvider } from "@/context/ThemeContext";
import SiteTelemetry from "@/components/SiteTelemetry";

const anuphan = Anuphan({
  variable: "--font-anuphan",
  subsets: ["thai", "latin"],
  display: "swap",
});

const schibstedGrotesk = Schibsted_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-serif",
  weight: ["400"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://chakarin.pics"),
  title: "CHAKARIN L. — Photographer based in Bangkok",
  description:
    "Photography by Chakarin L. (BeamingMotion), photographer based in Bangkok, Thailand. Thammasat University. Documentary, railway, and stage photography.",
  keywords: [
    "Chakarin Limudom",
    "Chakarin L.",
    "BeamingMotion",
    "Photographer based in Bangkok",
    "TU Photo",
    "Thammasat University",
    "chakarin.pics",
  ],
  authors: [{ name: "Chakarin Limudom", url: "https://chakarin.pics" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://chakarin.pics",
    title: "CHAKARIN L. — Photographer based in Bangkok",
    description:
      "Documentary, railway, and stage photography portfolio of Chakarin Limudom.",
    siteName: "CHAKARIN L. Portfolio",
    images: [
      {
        url: "https://chakarin.pics/og-image.png",
        width: 1200,
        height: 630,
        alt: "CHAKARIN L. — Photographer based in Bangkok (Southern Railway & Golden Sky)",
      },
      {
        url: "https://chakarin.pics/og-pavilion.png",
        width: 1200,
        height: 630,
        alt: "CHAKARIN L. — Khao Tao Floating Pavilion",
      },
      {
        url: "https://chakarin.pics/og-sunbeam.png",
        width: 1200,
        height: 630,
        alt: "CHAKARIN L. — Golden Sunbeam over Mountain Ridge",
      },
      {
        url: "https://chakarin.pics/og-crafts.png",
        width: 1200,
        height: 630,
        alt: "CHAKARIN L. — Spiderweb Crafts & Forest Canopy",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@beamingmotion",
    creator: "@beamingmotion",
    title: "CHAKARIN L. — Photographer based in Bangkok",
    description:
      "Documentary, railway, and stage photography portfolio of Chakarin Limudom.",
    images: ["https://chakarin.pics/og-image.png"],
  },
  alternates: {
    canonical: "https://chakarin.pics",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  other: {
    "fediverse:creator": "@beamingmotion@threads.net",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F8F8F6",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": "https://chakarin.pics/#person",
      name: "Chakarin Limudom",
      alternateName: ["จักริน ลิ้มป์อุดม", "Chakarin L.", "BeamingMotion"],
      jobTitle: "Photographer based in Bangkok",
      url: "https://chakarin.pics",
      image: "https://chakarin.pics/og-image.png",
      description:
        "Documentary, street, and stage photographer based in Bangkok, Thailand.",
      sameAs: [
        "https://www.instagram.com/beamingmotion",
        "https://x.com/beamingmotion",
        "https://github.com/BeamingM",
      ],
      knowsAbout: [
        "Documentary Photography",
        "Street Photography",
        "Photojournalism",
      ],
    },
    {
      "@type": "WebSite",
      "@id": "https://chakarin.pics/#website",
      url: "https://chakarin.pics",
      name: "CHAKARIN L. — Photographer based in Bangkok",
      inLanguage: "en",
      copyrightYear: 2026,
      copyrightHolder: { "@id": "https://chakarin.pics/#person" },
      publisher: { "@id": "https://chakarin.pics/#person" },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      style={{ colorScheme: "light" }}
      suppressHydrationWarning
      className={`${anuphan.variable} ${schibstedGrotesk.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <link rel="me" href="https://github.com/BeamingM" />
        <link rel="me" href="https://bsky.app/profile/chakarin.pics" />
        <link rel="me" href="https://www.instagram.com/beamingmotion" />
        <link rel="me" href="https://letterboxd.com/beamingmotion/" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body className="bg-[#F8F8F6] text-[#111110] antialiased font-sans">
        <Script id="light-theme-lock" strategy="beforeInteractive">
          {`(function(){try{document.documentElement.classList.remove('dark');document.documentElement.setAttribute('data-theme','light');document.documentElement.style.colorScheme='light';}catch(e){}})();`}
        </Script>
        {/* Skip to Main Content Link (WCAG 2.2 AA Bypass Blocks) */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:bg-[#111110] focus:text-[#F8F8F6] focus:rounded-full focus:shadow-md focus:font-sans focus:text-xs focus:font-medium"
        >
          Skip to main content
        </a>
        <ThemeProvider>
          <LanguageProvider>{children}</LanguageProvider>
        </ThemeProvider>
        <div className="h-card sr-only" aria-hidden="true">
          <a
            className="p-name u-url inline-block min-w-6 min-h-6"
            href="https://chakarin.pics"
            tabIndex={-1}
          >
            Chakarin Limudom
          </a>
          {/* eslint-disable-next-line @next/next/no-img-element -- Keep the h-card photo URL literal for microformats consumers. */}
          <img
            className="u-photo"
            src="https://chakarin.pics/photos/psctu-huahin-01.jpg"
            alt=""
            loading="lazy"
            decoding="async"
          />
          <span className="p-locality">Bangkok</span>
          <span className="p-country-name">Thailand</span>
        </div>
        <SiteTelemetry />
      </body>
    </html>
  );
}
