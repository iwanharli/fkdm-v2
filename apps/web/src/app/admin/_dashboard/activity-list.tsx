"use client";

import type { Dashboard } from "@fkdm/shared";
import { motion } from "motion/react";
import Link from "next/link";
import { Empty } from "@/components/admin/charts";
import { ago } from "@/lib/format";
import { cn } from "@/lib/utils";

type Activity = Dashboard["activity"][number];

const ACTIVITY = {
  created: {
    text: "dibuat",
    badge: "Baru",
    tone: "bg-[#eaf1ff] text-[#1d4fd7]",
    dot: "bg-[#3d7bf0]",
  },
  accepted: {
    text: "diterima",
    badge: "Diterima",
    tone: "bg-kelapa/15 text-[#1d6b4c]",
    dot: "bg-kelapa",
  },
  rejected: {
    text: "ditolak",
    badge: "Ditolak",
    tone: "bg-ondel/10 text-ondel-2",
    dot: "bg-ondel",
  },
  submitted: {
    text: "dikembalikan ke antrean",
    badge: "Menunggu",
    tone: "bg-emas/20 text-[#8a5a00]",
    dot: "bg-emas",
  },
  comment: {
    text: "mendapat catatan",
    badge: "Catatan",
    tone: "bg-malam/[0.06] text-tinta/70",
    dot: "bg-tinta/40",
  },
  assigned: {
    text: "ditugaskan",
    badge: "Penugasan",
    tone: "bg-[#efe7ff] text-[#6a35c9]",
    dot: "bg-[#a06cf5]",
  },
  unassigned: {
    text: "dilepas dari petugas",
    badge: "Penugasan",
    tone: "bg-[#efe7ff] text-[#6a35c9]",
    dot: "bg-[#a06cf5]",
  },
};

const describe = (a: Activity) =>
  a.type === "status_changed" ? ACTIVITY[a.toStatus ?? "submitted"] : ACTIVITY[a.type];

/** Latest report history (created, reviewed, notes) as a timeline. */
export function ActivityList({
  items,
  compact = false,
}: {
  items: Dashboard["activity"];
  /** Tighter rows for small panels (command center). */
  compact?: boolean;
}) {
  if (!items.length) return <Empty />;
  return (
    <ol
      className={cn(
        "relative before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-malam/10",
        compact ? "space-y-2" : "space-y-4",
      )}
    >
      {items.map((a, i) => {
        const d = describe(a);
        return (
          <motion.li
            key={a.id}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: i * 0.03 }}
            className="relative flex gap-3 pl-6"
          >
            <span
              className={cn(
                "absolute top-1.5 left-0 size-[11px] rounded-full ring-2 ring-white",
                d.dot,
              )}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <Link
                href={`/admin/reports/${a.reportCode}`}
                className="block truncate text-sm font-semibold text-malam hover:underline"
                title={a.reportTitle}
              >
                Laporan {a.reportCode} {d.text}
              </Link>
              <p className="truncate text-xs text-tinta/65">
                {ago(a.createdAt)}
                {a.actorName && ` · oleh ${a.actorName}`}
              </p>
            </div>
            <span
              className={cn(
                "h-fit shrink-0 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
                compact ? "py-0.5" : "py-1",
                d.tone,
              )}
            >
              {d.badge}
            </span>
          </motion.li>
        );
      })}
    </ol>
  );
}
