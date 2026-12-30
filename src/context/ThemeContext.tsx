"use client";

import { useEffect, ReactNode } from "react";

export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.remove("dark");
    document.documentElement.setAttribute("data-theme", "light");
    document.documentElement.style.colorScheme = "light";
    try {
      localStorage.removeItem("portfolio_theme");
    } catch {
      // Ignore storage access errors
    }
  }, []);

  return children;
}
