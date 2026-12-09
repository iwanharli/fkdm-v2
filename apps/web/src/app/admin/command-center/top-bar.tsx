"use client";
import { Flag, Maximize, Minimize } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Top bar pieces: the headline ticker, live state, the WIB clock and its icon buttons.

/* ================================================================ top bar */

export type TickerItem = { id: string; tone: string; text: string; onClick: () => void };

export function Ticker({ items }: { items: TickerItem[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % items.length), 6000);
    return () => clearInterval(t);
  }, [items.length]);
  const at = items.length ? i % items.length : 0;
  const item = items[at];
  return (
    <div className="hidden h-9 min-w-0 flex-1 items-center gap-3 rounded-lg bg-malam/[0.03] px-3 ring-1 ring-malam/10 min-[1600px]:flex">
      <span className="flex shrink-0 items-center gap-1.5 text-xs font-extrabold tracking-[0.16em] text-ondel">
        <Flag className="size-3.5" aria-hidden="true" /> ISU TERKINI
      </span>
      <span className="h-5 w-px bg-malam/10" />
      <div className="relative h-6 min-w-0 flex-1 overflow-hidden" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {item ? (
            <motion.button
              type="button"
              key={item.id}
              onClick={item.onClick}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 flex items-center gap-2 text-left text-sm font-bold text-malam hover:text-ondel"
            >
              <span className={cn("size-2 shrink-0 rounded-full", item.tone)} />
              <span className="truncate">{item.text}</span>
            </motion.button>
          ) : (
            <span className="absolute inset-0 flex items-center text-sm text-tinta/70">
              Tidak ada isu menonjol.
            </span>
          )}
        </AnimatePresence>
      </div>
      {items.length > 1 && (
        <span className="flex shrink-0 gap-1" aria-hidden="true">
          {items.slice(0, 8).map((it, n) => (
            <span
              key={it.id}
              className={cn(
                "h-1.5 rounded-full transition-all",
                n === at ? "w-5 bg-[#1d4fd7]" : "w-1.5 bg-malam/20",
              )}
            />
          ))}
        </span>
      )}
    </div>
  );
}

export function LiveBadge({
  offline,
  syncing,
  updatedAt,
}: {
  offline: boolean;
  syncing: boolean;
  updatedAt: number;
}) {
  const last = updatedAt
    ? `Diperbarui ${new Date(updatedAt).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta" })} WIB, otomatis tiap 15 detik`
    : "Memuat data";
  return (
    <span
      role="status"
      title={offline ? "Koneksi terputus, mencoba lagi" : last}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-extrabold tracking-[0.18em] ring-1",
        offline
          ? "bg-ondel/10 text-ondel ring-ondel/30"
          : "bg-kelapa/10 text-[#1d6b4c] ring-kelapa/25",
      )}
    >
      <span className="relative flex size-2">
        {!offline && (
          <span
            className={cn(
              "absolute inset-0 rounded-full bg-kelapa opacity-60",
              syncing ? "animate-ping" : "animate-pulse",
            )}
          />
        )}
        <span className={cn("relative size-2 rounded-full", offline ? "bg-ondel" : "bg-kelapa")} />
      </span>
      {offline ? "TERPUTUS" : "LIVE"}
    </span>
  );
}

const CLOCK = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  weekday: "short",
  day: "numeric",
  month: "short",
});

export function WibClock({ now }: { now: number }) {
  const p = Object.fromEntries(CLOCK.formatToParts(now).map((x) => [x.type, x.value]));
  return (
    <span className="hidden h-9 items-center gap-2.5 rounded-lg px-3 ring-1 ring-malam/10 md:flex">
      <span className="text-xs font-semibold text-tinta/70">
        {p.weekday}, {p.day} {p.month}
      </span>
      <span className="font-mono text-base font-bold text-malam tabular-nums">
        {p.hour}:{p.minute}
        <span className="text-tinta/70">:{p.second}</span>
      </span>
      <span className="text-xs font-extrabold tracking-wider text-[#8a5a00]">WIB</span>
    </span>
  );
}

export function IconToggle({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "grid size-9 place-items-center rounded-lg ring-1 transition",
        pressed ? "bg-malam text-white ring-malam" : "text-malam ring-malam/15 hover:bg-malam/5",
      )}
    >
      {children}
    </button>
  );
}

export function FullscreenButton() {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  return (
    <IconToggle
      label={full ? "Keluar dari layar penuh" : "Layar penuh"}
      pressed={full}
      onClick={() =>
        full ? document.exitFullscreen() : document.documentElement.requestFullscreen()
      }
    >
      {full ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
    </IconToggle>
  );
}
