"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { flushSync } from "react-dom";
import TopNav from "@/components/TopNav";
import EditorialPhotobook, {
  buildCollageOrder,
  orderPhotosByNarrative,
} from "@/components/EditorialPhotobook";
import SiteFooter from "@/components/SiteFooter";
import PhotoModal from "@/components/PhotoModal";
import AtelierDrawer from "@/components/AtelierDrawer";
import { galleryItems, PhotoItem } from "@/config/gallery";
import { triggerHaptic } from "@/utils/haptics";

const VALID_SECTIONS = new Set(["all", "personal", "tu-photo", "psctu"]);
const DEFAULT_HOME_TITLE = "CHAKARIN L. — Photographer based in Bangkok";

type ViewTransitionDocument = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    ready?: Promise<void>;
    finished: Promise<void>;
  };
};

function canRunViewTransition(): boolean {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return false;
  }
  if (document.hidden) {
    return false;
  }
  const doc = document as ViewTransitionDocument;
  if (typeof doc.startViewTransition !== "function") {
    return false;
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return false;
  }
  return true;
}

function buildPortfolioUrl(
  section: string,
  photoId: string | null
): string {
  const params = new URLSearchParams();
  if (section && section !== "all") {
    params.set("section", section);
  }
  if (photoId) {
    params.set("photo", photoId);
  }
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}

export default function Home({ collageSeed }: { collageSeed: number }) {
  const [stableSeed] = useState(collageSeed);
  const [activeSection, setActiveSection] = useState<string>("all");
  const [isAtelierOpen, setIsAtelierOpen] = useState<boolean>(false);
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoItem | null>(null);

  const runViewTransition = useCallback((update: () => void) => {
    if (!canRunViewTransition()) {
      update();
      return;
    }

    const doc = document as ViewTransitionDocument;
    try {
      const transition = doc.startViewTransition!(() => {
        flushSync(update);
      });
      transition.ready?.catch(() => {});
      transition.finished?.catch(() => {});
    } catch {
      update();
    }
  }, []);

  // Sync section, view mode & ?photo=<id> deep-link from URL & listen to popstate
  useEffect(() => {
    const syncFromUrl = () => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);

      const sec = params.get("section");
      setActiveSection(sec && VALID_SECTIONS.has(sec) ? sec : "all");

      const photoParam = params.get("photo");
      if (photoParam) {
        const match = galleryItems.find((item) => item.id === photoParam) ?? null;
        setSelectedPhoto(match);
      } else {
        setSelectedPhoto(null);
      }
    };

    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  // Filter gallery items by active section in cohesive narrative chapter order
  const displayedPhotos = useMemo(() => {
    const filtered =
      activeSection === "all"
        ? galleryItems
        : galleryItems.filter((item) => item.sectionId === activeSection);
    return orderPhotosByNarrative(filtered);
  }, [activeSection]);

  // Freeze collage order using initial server seed so soft-nav never reshuffles mid-session
  const collagePhotos = useMemo(
    () => buildCollageOrder(displayedPhotos, stableSeed),
    [displayedPhotos, stableSeed]
  );

  // Keep document.title synchronized immediately on open/navigate/Escape close
  useEffect(() => {
    document.title = selectedPhoto
      ? `${selectedPhoto.series} — CHAKARIN L.`
      : DEFAULT_HOME_TITLE;
  }, [selectedPhoto]);

  const handleSelectSection = useCallback(
    (sectionId: string) => {
      triggerHaptic("light");
      runViewTransition(() => {
        setActiveSection(sectionId);
      });
      if (typeof window !== "undefined") {
        const newUrl = buildPortfolioUrl(sectionId, null);
        window.history.pushState(
          { section: sectionId },
          "",
          newUrl
        );
        if (window.scrollY > 24) {
          const archive = document.getElementById("photos-archive");
          archive?.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
          });
        }
      }
    },
    [runViewTransition]
  );


  const handleModalSelectPhoto = useCallback((photo: PhotoItem) => {
    const url = new URL(window.location.href);
    const openingFromGallery = !url.searchParams.has("photo");
    url.searchParams.set("photo", photo.id);

    if (openingFromGallery) {
      window.history.pushState({ ...window.history.state, galleryPhotoEntry: true }, "", url);
    } else {
      window.history.replaceState(window.history.state, "", url);
    }
    setSelectedPhoto(photo);
  }, []);

  const handleModalClose = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("photo");

    if (window.history.state?.galleryPhotoEntry) {
      window.history.back();
    } else {
      window.history.replaceState(window.history.state, "", url);
    }
    setSelectedPhoto(null);
  }, []);

  const handleModalNext = useCallback(() => {
    if (!selectedPhoto || collagePhotos.length === 0) return;
    const curIdx = collagePhotos.findIndex((p) => p.id === selectedPhoto.id);
    if (curIdx !== -1) {
      const nextIdx = (curIdx + 1) % collagePhotos.length;
      handleModalSelectPhoto(collagePhotos[nextIdx]);
    } else {
      handleModalSelectPhoto(collagePhotos[0]);
    }
  }, [selectedPhoto, collagePhotos, handleModalSelectPhoto]);

  const handleModalPrev = useCallback(() => {
    if (!selectedPhoto || collagePhotos.length === 0) return;
    const curIdx = collagePhotos.findIndex((p) => p.id === selectedPhoto.id);
    if (curIdx !== -1) {
      const prevIdx =
        (curIdx - 1 + collagePhotos.length) % collagePhotos.length;
      handleModalSelectPhoto(collagePhotos[prevIdx]);
    } else {
      handleModalSelectPhoto(collagePhotos[collagePhotos.length - 1]);
    }
  }, [selectedPhoto, collagePhotos, handleModalSelectPhoto]);

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "CHAKARIN L. — Documentary & Editorial Photography Showcase",
    url: "https://chakarin.pics",
    about: { "@id": "https://chakarin.pics/#person" },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: galleryItems.length,
      itemListElement: galleryItems.map((photo, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        item: {
          "@type": "VisualArtwork",
          name: photo.title,
          alternateName: photo.titleTh,
          artform: "Photography",
          artMedium: "Digital Photography",
          creator: { "@type": "Person", name: "Chakarin Limudom" },
          image: `https://chakarin.pics${photo.src}`,
          contentLocation: { "@type": "Place", name: photo.specs.location },
          dateCreated: photo.specs.shootDate || String(photo.specs.year),
          description: `${photo.series} · ${photo.specs.location}`,
          copyrightNotice: "© 2026 Chakarin Limudom. All Rights Reserved.",
          creditText: "Chakarin Limudom (CHAKARIN L.)",
          acquireLicensePage: "https://chakarin.pics/about",
        },
      })),
    },
  };

  return (
    <div className="relative min-h-screen bg-[#F8F8F6] text-[#111110] selection:bg-[#111110] selection:text-[#F8F8F6]">
      {/* Sticky Monochrome Top Navigation with Category & View Mode Controls */}
      <TopNav
        onOpenAbout={() => setIsAtelierOpen(true)}
        onSelectSection={handleSelectSection}
        activeSection={activeSection}
        isDrawerOpen={isAtelierOpen}
      />

      <main id="main-content" tabIndex={-1} className="relative">
        <h1 className="sr-only">
          จักริน ลิ้มป์อุดม — Photographer based in Bangkok (Chakarin Limudom)
        </h1>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(collectionJsonLd).replace(/</g, "\\u003c"),
          }}
        />

        {/* Editorial Monograph Gallery */}
        <EditorialPhotobook
          items={collagePhotos}
          activeSection={activeSection}
          onSelectPhoto={handleModalSelectPhoto}
          onSelectSection={handleSelectSection}
        />
      </main>

      {/* Swiss-Monograph Editorial Sitemap & Footer */}
      <SiteFooter
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
      />

      {/* Darkroom Loupe Lightbox with Split Frame Notes Rail & Tick Scrubber */}
      <PhotoModal
        photo={selectedPhoto}
        photos={collagePhotos}
        onClose={handleModalClose}
        onNext={handleModalNext}
        onPrev={handleModalPrev}
        onSelectPhoto={handleModalSelectPhoto}
        currentIndex={
          selectedPhoto
            ? collagePhotos.findIndex((p) => p.id === selectedPhoto.id) + 1
            : undefined
        }
        totalCount={collagePhotos.length}
      />

      {/* Slide-over Profile & Contact Panel (Unified Mobile Hamburger Drawer) */}
      <AtelierDrawer
        isOpen={isAtelierOpen}
        onClose={() => setIsAtelierOpen(false)}
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
      />
    </div>
  );
}
