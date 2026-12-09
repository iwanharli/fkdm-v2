"use client";

import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

// Fixed star dots on the night track.
const STARS = [
  { left: "18%", top: "28%", size: 2 },
  { left: "30%", top: "62%", size: 1.5 },
  { left: "44%", top: "30%", size: 1.5 },
] as const;

/**
 * Sun/moon switch (public pages and the signed-in panels). Its look follows the `dark:` variant (set before the
 * first paint), so it never flashes the wrong state while the page hydrates. Literal colours, not
 * the palette names: the panels swap malam/krem at night (.app-theme), which would invert it.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Mode gelap"
      title={dark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setTheme(dark ? "light" : "dark", { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      }}
      className={cn(
        "group relative h-8 w-[3.75rem] shrink-0 overflow-hidden rounded-full shadow-[inset_0_1px_3px_rgba(0,0,0,0.25)] ring-1 transition-[box-shadow,background-color] duration-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emas",
        "bg-gradient-to-b from-[#7cc4ec] to-[#cfe8f6] ring-[#0b1736]/15",
        "dark:from-[#1c2f63] dark:to-[#0b1736] dark:ring-white/20",
        className,
      )}
    >
      {/* Day: two small clouds. */}
      <span className="absolute top-[0.95rem] right-2 h-2 w-4 rounded-full bg-white/90 transition duration-500 dark:translate-y-4 dark:opacity-0" />
      <span className="absolute top-[0.6rem] right-[1.1rem] size-2.5 rounded-full bg-white/90 transition duration-500 dark:translate-y-4 dark:opacity-0" />
      {/* Night: stars. */}
      {STARS.map((s) => (
        <span
          key={s.left}
          className="absolute -translate-y-3 rounded-full bg-[#fff] opacity-0 transition duration-500 dark:translate-y-0 dark:opacity-90"
          style={{ left: s.left, top: s.top, width: s.size, height: s.size }}
        />
      ))}
      {/* Knob: the sun slides right and turns into a crescent moon. */}
      <span className="absolute top-1 left-1 size-6 rounded-full bg-emas shadow-[0_0_10px_2px_rgba(245,184,46,0.55)] transition-all duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] group-hover:scale-105 dark:translate-x-[1.75rem] dark:bg-[#fbf3e4] dark:shadow-[0_0_10px_1px_rgba(251,243,228,0.35)]">
        <span className="absolute -top-1 -right-1 size-5 scale-0 rounded-full bg-[#13224b] transition duration-500 dark:scale-100" />
      </span>
    </button>
  );
}
