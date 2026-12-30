export interface NowItem {
  label: string;
  detail?: string;
  href?: string;
  rating?: string;
  tag?: string;
}

export interface RotationTrack {
  artist: string;
  title: string;
  mood: string;
}

export const nowConfig = {
  updatedAt: "December 2026",
  location: "Bangkok, Thailand",
  /**
   * Add your Letterboxd username here (e.g. "beamingmotion") to automatically
   * pull your latest watched films from https://letterboxd.com/<username>/rss/
   */
  letterboxdUsername: "beamingmotion",
  workingOn: [
    {
      label: "Political Science (International Relations)",
      detail: "Thammasat University — coursework, essays, and campus life.",
      tag: "TU",
    },
    {
      label: "chakarin.pics",
      detail: "Curating and refining my personal photography archive.",
      tag: "Web",
    },
    {
      label: "TU Photo",
      detail: "Documenting student events and everyday light around Rangsit.",
      tag: "Archive",
    },
  ] as NowItem[],
  watchingFallback: [
    {
      label: "Recent film log on Letterboxd",
      detail: "View watched films and ratings directly on Letterboxd.",
      href: "https://letterboxd.com/beamingmotion/",
    },
  ] as NowItem[],
  rotationTracks: [
    {
      artist: "Taylor Swift",
      title: "The Tortured Poets Department",
      mood: "Late-night writing",
    },
    {
      artist: "Lorde",
      title: "Melodrama",
      mood: "Bangkok rain",
    },
    {
      artist: "Chappell Roan",
      title: "The Rise and Fall of a Midwest Princess",
      mood: "Commute energy",
    },
    {
      artist: "Charli XCX",
      title: "BRAT",
      mood: "Editing sprint",
    },
    {
      artist: "Dua Lipa",
      title: "Future Nostalgia",
      mood: "Golden hour",
    },
  ] as RotationTrack[],
  following: [
    {
      label: "Formula 1",
      detail: "Cheering on Williams Racing.",
      tag: "2026 Season",
    },
    {
      label: "Global Affairs & Essays",
      detail: "International politics, economic shifts, and long-form journalism.",
      tag: "Reading",
    },
  ] as NowItem[],
};
