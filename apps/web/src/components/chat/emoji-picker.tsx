"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

// A curated set (no 3 000-emoji library): what people use in a neighbourhood chat, plus the
// weather and incident signs that come up in reports.
const GROUPS: { id: string; label: string; icon: string; emoji: string[] }[] = [
  {
    id: "wajah",
    label: "Wajah",
    icon: "😀",
    emoji: [
      "😀",
      "😃",
      "😄",
      "😁",
      "😆",
      "😅",
      "😂",
      "🤣",
      "😊",
      "🙂",
      "😉",
      "😍",
      "🥰",
      "😘",
      "😋",
      "😎",
      "🤗",
      "🤔",
      "🤨",
      "😐",
      "😑",
      "🙄",
      "😏",
      "😌",
      "😴",
      "😷",
      "🤒",
      "🤕",
      "🥵",
      "🥶",
      "😵",
      "🤯",
      "😳",
      "🥺",
      "😢",
      "😭",
      "😤",
      "😠",
      "😡",
      "😱",
      "😨",
      "😰",
      "😥",
      "🙏",
      "🤐",
      "🫡",
      "🫢",
      "😇",
    ],
  },
  {
    id: "gestur",
    label: "Gestur",
    icon: "👍",
    emoji: [
      "👍",
      "👎",
      "👌",
      "✌️",
      "🤞",
      "🤝",
      "👏",
      "🙌",
      "👐",
      "🤲",
      "🙏",
      "💪",
      "👋",
      "✋",
      "🤚",
      "👆",
      "👇",
      "👉",
      "👈",
      "☝️",
      "✍️",
      "🫶",
      "🤙",
      "👊",
      "✊",
      "🫵",
      "👀",
      "🧠",
      "🫂",
      "🙋",
      "🙆",
      "🙅",
    ],
  },
  {
    id: "hati",
    label: "Hati",
    icon: "❤️",
    emoji: [
      "❤️",
      "🧡",
      "💛",
      "💚",
      "💙",
      "💜",
      "🤍",
      "🖤",
      "💔",
      "❣️",
      "💕",
      "💖",
      "💯",
      "✨",
      "🌟",
      "⭐",
      "🎉",
      "🎊",
      "🎁",
      "🏆",
      "🥇",
      "🎯",
      "🔥",
      "💥",
    ],
  },
  {
    id: "cuaca",
    label: "Alam & cuaca",
    icon: "🌧️",
    emoji: [
      "☀️",
      "🌤️",
      "⛅",
      "🌥️",
      "☁️",
      "🌦️",
      "🌧️",
      "⛈️",
      "🌩️",
      "🌪️",
      "🌫️",
      "🌊",
      "💧",
      "☔",
      "🌈",
      "❄️",
      "🌳",
      "🌴",
      "🌱",
      "🍃",
      "🌸",
      "🌻",
      "🐈",
      "🐕",
      "🐀",
      "🦟",
      "🐍",
      "🐒",
    ],
  },
  {
    id: "situasi",
    label: "Situasi",
    icon: "🚨",
    emoji: [
      "🚨",
      "⚠️",
      "🚧",
      "🚒",
      "🚑",
      "🚓",
      "👮",
      "🧑‍🚒",
      "🏥",
      "🏠",
      "🏘️",
      "🏫",
      "🕌",
      "⛪",
      "🏛️",
      "🛣️",
      "🚦",
      "🚗",
      "🏍️",
      "🚌",
      "🚚",
      "🚲",
      "⛽",
      "🔌",
      "💡",
      "🔦",
      "🧯",
      "🩹",
      "💊",
      "🗑️",
      "♻️",
      "📍",
    ],
  },
  {
    id: "benda",
    label: "Benda & simbol",
    icon: "📌",
    emoji: [
      "📌",
      "📎",
      "📝",
      "📋",
      "📄",
      "📷",
      "📸",
      "🎥",
      "📱",
      "💻",
      "📞",
      "📢",
      "📣",
      "🔔",
      "🗓️",
      "⏰",
      "✅",
      "☑️",
      "✔️",
      "❌",
      "❎",
      "❓",
      "❗",
      "‼️",
      "⬆️",
      "⬇️",
      "➡️",
      "⬅️",
      "🔴",
      "🟠",
      "🟡",
      "🟢",
      "🔵",
      "🟣",
      "⚫",
      "⚪",
      "🆗",
      "🆘",
      "🔝",
      "🇮🇩",
    ],
  },
];

const RECENT_KEY = "fkdm-chat-emoji";
const readRecent = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
};
export function rememberEmoji(e: string) {
  try {
    const next = [e, ...readRecent().filter((x) => x !== e)].slice(0, 16);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {}
}

/** A popover grid of emoji in tabs, with the recently used ones first. */
export function EmojiPicker({
  onPick,
  onClose,
  className,
}: {
  onPick: (emoji: string) => void;
  onClose: () => void;
  className?: string;
}) {
  const recent = readRecent();
  const groups = recent.length
    ? [{ id: "baru", label: "Terakhir dipakai", icon: "🕘", emoji: recent }, ...GROUPS]
    : GROUPS;
  const [tab, setTab] = useState(groups[0]?.id ?? "wajah");
  const box = useRef<HTMLDivElement>(null);
  const current = groups.find((g) => g.id === tab) ?? groups[0];

  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) onClose();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc, true);
    };
  }, [onClose]);

  return (
    <div
      ref={box}
      role="dialog"
      aria-label="Pilih emoji"
      className={cn(
        "z-40 w-[312px] rounded-2xl bg-white p-2 shadow-[0_16px_40px_-10px_rgba(11,23,54,0.35)] ring-1 ring-malam/[0.08]",
        className,
      )}
    >
      <div className="flex gap-0.5 border-b border-malam/[0.07] pb-1.5" role="tablist">
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={g.id === tab}
            title={g.label}
            aria-label={g.label}
            onClick={() => setTab(g.id)}
            className={cn(
              "flex h-8 flex-1 items-center justify-center rounded-lg text-base transition",
              g.id === tab ? "bg-krem" : "opacity-70 hover:bg-krem/60 hover:opacity-100",
            )}
          >
            {g.icon}
          </button>
        ))}
      </div>
      <p className="px-1 pt-2 pb-1 text-[11px] font-bold text-tinta/60">{current?.label}</p>
      <div className="grid grid-cols-8 gap-0.5">
        {current?.emoji.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => {
              rememberEmoji(e);
              onPick(e);
            }}
            className="flex aspect-square w-full items-center justify-center rounded-lg text-xl transition hover:scale-110 hover:bg-krem"
            aria-label={e}
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
