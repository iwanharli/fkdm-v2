"use client";

import type { Dashboard } from "@fkdm/shared";
import { Eye, Tag } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { Empty } from "@/components/admin/charts";
import { StatusBadge } from "@/components/report/status-badge";
import { shortRegion } from "@/lib/format";

/** The five newest reports in the current filter, as a compact table. */
export function LatestTable({ reports }: { reports: Dashboard["latest"] }) {
  if (!reports.length) return <Empty />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[540px] text-left text-sm">
        <thead className="text-xs text-tinta/55">
          <tr className="border-b border-malam/[0.07]">
            <th className="py-3 pl-5 font-bold">No.</th>
            <th className="px-3 py-3 font-bold">Tanggal</th>
            <th className="px-3 py-3 font-bold">Kategori</th>
            <th className="px-3 py-3 font-bold">Lokasi</th>
            <th className="px-3 py-3 font-bold">Status</th>
            <th className="py-3 pr-5 text-center font-bold">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-malam/[0.05]">
          {reports.map((r, i) => (
            <motion.tr
              key={r.code}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.03 }}
              className="transition-colors hover:bg-krem/40"
            >
              <td className="py-3 pl-5 text-tinta/60 tabular-nums">{i + 1}</td>
              <td className="px-3 py-2.5 whitespace-nowrap">
                <span className="block text-tinta/85">
                  {r.createdAt.toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
                <span className="block text-xs text-tinta/50">
                  {r.createdAt.toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </td>
              <td className="px-3 py-3">
                <span className="inline-flex max-w-40 items-center gap-1.5 rounded-full bg-[#eaf1ff] px-2.5 py-1 text-xs font-semibold text-[#1d4fd7]">
                  <Tag className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{r.categoryName ?? "Tanpa kategori"}</span>
                </span>
              </td>
              <td className="max-w-36 truncate px-3 py-3 text-tinta/80">
                {shortRegion(r.regionName)}
              </td>
              <td className="px-3 py-3">
                <StatusBadge status={r.status} />
              </td>
              <td className="py-3 pr-5 text-center">
                <Link
                  href={`/admin/reports/${r.code}`}
                  className="inline-flex size-8 items-center justify-center rounded-lg bg-malam text-white transition hover:bg-malam-3"
                  aria-label={`Buka laporan ${r.title}`}
                  title={r.title}
                >
                  <Eye className="size-4" aria-hidden="true" />
                </Link>
              </td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
