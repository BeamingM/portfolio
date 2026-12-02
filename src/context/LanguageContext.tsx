"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type Language = "th" | "en";

interface LanguageContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (key: string) => string;
}

const translations: Record<string, { th: string; en: string }> = {
  // Navigation & Header
  navAll: { th: "ทั้งหมด", en: "ALL ARCHIVE" },
  navPersonal: { th: "ภาพส่วนตัว", en: "PERSONAL PROJECTS" },
  navTuPhoto: { th: "กิจกรรม มธ.", en: "TU PHOTO" },
  navPscTu: { th: "PSC.TU", en: "PSC.TU" },
  aboutMe: { th: "เกี่ยวกับฉัน", en: "About Me" },

  // Brand Tagline
  tagline: { th: "ช่างภาพประจำกรุงเทพมหานคร", en: "Photographer based in Bangkok" },

  // Drawer
  getInTouch: { th: "ช่องทางติดต่อ", en: "GET IN TOUCH" },
};

const LanguageContext = createContext<LanguageContextType>({
  lang: "th",
  setLang: () => {},
  toggleLang: () => {},
  t: (key: string) => key,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang: Language = "en";


  const setLang = () => {};

  const toggleLang = () => {};

  const t = (key: string): string => {
    if (translations[key]) {
      return translations[key][lang];
    }
    return key;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
