"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { flushSync } from "react-dom";
import TopNav from "@/components/TopNav";
import EditorialPhotobook, {
  orderPhotosByNarrative,
} from "@/components/EditorialPhotobook";
import SiteFooter from "@/components/SiteFooter";
import PhotoModal from "@/components/PhotoModal";
import AtelierDrawer from "@/components/AtelierDrawer";
import { galleryItems, gallerySections, PhotoItem } from "@/config/gallery";
import { triggerHaptic } from "@/utils/haptics";

const VALID_SECTIONS = new Set(["all", "personal", "tu-photo", "psctu"]);

type ViewTransitionDocument = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    finished: Promise<void>;
  };
};

function canRunViewTransition(): boolean {
  if (typeof document === "undefined" || typeof window === "undefined") {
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
  const [activeSection, setActiveSection] = useState<string>("all");
  const [isAtelierOpen, setIsAtelierOpen] = useState<boolean>(false);
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoItem | null>(null);
  const [transitioningPhotoId, setTransitioningPhotoId] = useState<
    string | null
  >(null);

  const runViewTransition = useCallback(
    (update: () => void, platePhotoId?: string) => {
      if (!canRunViewTransition()) {
        update();
        return;
      }

      const doc = document as ViewTransitionDocument;
      if (platePhotoId) {
        flushSync(() => {
          setTransitioningPhotoId(platePhotoId);
        });
      }

      try {
        const transition = doc.startViewTransition!(() => {
          flushSync(update);
        });
        transition.finished
          .catch(() => {})
          .finally(() => {
            if (platePhotoId) {
              setTransitioningPhotoId((current) =>
                current === platePhotoId ? null : current
              );
            }
          });
      } catch {
        update();
        if (platePhotoId) {
          setTransitioningPhotoId(null);
        }
      }
    },
    []
  );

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

  // Compute section counts based on available gallery photos
  const sectionCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: galleryItems.length,
    };
    gallerySections.forEach((sec) => {
      if (sec.id !== "all") {
        counts[sec.id] = galleryItems.filter(
          (item) => item.sectionId === sec.id
        ).length;
      }
    });
    return counts;
  }, []);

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
    if (!selectedPhoto || displayedPhotos.length === 0) return;
    const curIdx = displayedPhotos.findIndex((p) => p.id === selectedPhoto.id);
    if (curIdx !== -1) {
      const nextIdx = (curIdx + 1) % displayedPhotos.length;
      handleModalSelectPhoto(displayedPhotos[nextIdx]);
    } else {
      handleModalSelectPhoto(displayedPhotos[0]);
    }
  }, [selectedPhoto, displayedPhotos, handleModalSelectPhoto]);

  const handleModalPrev = useCallback(() => {
    if (!selectedPhoto || displayedPhotos.length === 0) return;
    const curIdx = displayedPhotos.findIndex((p) => p.id === selectedPhoto.id);
    if (curIdx !== -1) {
      const prevIdx =
        (curIdx - 1 + displayedPhotos.length) % displayedPhotos.length;
      handleModalSelectPhoto(displayedPhotos[prevIdx]);
    } else {
      handleModalSelectPhoto(displayedPhotos[displayedPhotos.length - 1]);
    }
  }, [selectedPhoto, displayedPhotos, handleModalSelectPhoto]);

  // Global keyboard shortcuts when modal/drawer closed: G (Monograph <-> Contact), I (Index <-> Monograph)
  useEffect(() => {
    if (selectedPhoto || isAtelierOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.repeat ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        return;
      }

    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedPhoto, isAtelierOpen]);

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
        counts={sectionCounts}
        isDrawerOpen={isAtelierOpen}
      />

      <main id="main-content" tabIndex={-1} className="relative">
        <h1 className="sr-only">
          จักริน ลิ้มป์อุดม — Photographer based in Bangkok (Chakarin Limudom)
        </h1>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
        />

        {/* 3-Mode Archival Exhibition Engine: Monograph | Contact Sheet | Archival Index */}
        <EditorialPhotobook
          items={displayedPhotos}
          collageSeed={collageSeed}
          activeSection={activeSection}
          onSelectPhoto={handleModalSelectPhoto}
          onSelectSection={handleSelectSection}
          isModalOpen={Boolean(selectedPhoto) || isAtelierOpen}
          transitioningPhotoId={transitioningPhotoId}
        />
      </main>

      {/* Swiss-Monograph Editorial Sitemap & Footer */}
      <SiteFooter
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        counts={sectionCounts}
      />

      {/* Darkroom Loupe Lightbox with Split Frame Notes Rail & Tick Scrubber */}
      <PhotoModal
        photo={selectedPhoto}
        photos={displayedPhotos}
        onClose={handleModalClose}
        onNext={handleModalNext}
        onPrev={handleModalPrev}
        onSelectPhoto={handleModalSelectPhoto}
        isTransitioning={
          selectedPhoto !== null && transitioningPhotoId === selectedPhoto.id
        }
        currentIndex={
          selectedPhoto
            ? displayedPhotos.findIndex((p) => p.id === selectedPhoto.id) + 1
            : undefined
        }
        totalCount={displayedPhotos.length}
      />

      {/* Slide-over Profile & Contact Panel (Unified Mobile Hamburger Drawer) */}
      <AtelierDrawer
        isOpen={isAtelierOpen}
        onClose={() => setIsAtelierOpen(false)}
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        counts={sectionCounts}
      />
    </div>
  );
}
