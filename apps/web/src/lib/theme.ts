"use client";

import { useEffect, useState } from "react";
import { THEME_KEY } from "./theme-script";

export type Theme = "light" | "dark";

const current = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

/**
 * The active theme and a setter. `null` until mounted (the server cannot know it). Without a
 * saved choice the theme follows the device setting as it changes.
 */
export function useTheme() {
  const [theme, setThemeState] = useState<Theme | null>(null);

  useEffect(() => {
    setThemeState(current());
    const media = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (localStorage.getItem(THEME_KEY)) return;
      apply(media.matches ? "dark" : "light");
      setThemeState(current());
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  /** Switch theme; with `from` (the toggle's centre) the new theme grows as a circle from it. */
  function setTheme(next: Theme, from?: { x: number; y: number }) {
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
    const change = () => {
      apply(next);
      setThemeState(next);
    };
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!from || reduce || !document.startViewTransition) return change();
    const root = document.documentElement.style;
    root.setProperty("--theme-x", `${from.x}px`);
    root.setProperty("--theme-y", `${from.y}px`);
    root.setProperty(
      "--theme-r",
      `${Math.hypot(Math.max(from.x, innerWidth - from.x), Math.max(from.y, innerHeight - from.y))}px`,
    );
    document.startViewTransition(change);
  }

  return { theme, setTheme };
}
