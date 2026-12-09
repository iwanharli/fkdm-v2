"use client";

import { RELIABILITY_MIN_DECIDED, type ReportDetail } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, UserCheck } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { orpc } from "@/lib/api";
import { nf } from "@/lib/format";
import { cn } from "@/lib/utils";

const LEVEL = {
  baik: { label: "Baik", tone: "bg-kelapa/12 text-[#1d6b4c]" },
  sedang: { label: "Sedang", tone: "bg-emas/20 text-[#8a5a00]" },
  perhatian: { label: "Perlu perhatian", tone: "bg-ondel/10 text-ondel-2" },
  baru: { label: "Pelapor baru", tone: "bg-malam/[0.06] text-tinta/70" },
} as const;

/**
 * The reporter's other reports and how they were decided, as a hint while deciding on this one
 * (admins and superadmins; hidden for sensitive reports the officer may not trace).
 */
export function ReporterRecordCard({ report }: { report: ReportDetail }) {
  const record = useQuery(
    orpc.admin.reports.reporterRecord.queryOptions({ input: { code: report.code } }),
  );
  const r = record.data;
  if (!r) return null;
  const decided = r.accepted + r.rejected;
  const rate = decided ? Math.round((r.accepted / decided) * 100) : null;
  const level = LEVEL[r.level];

  return (
    <Card
      icon={UserCheck}
      title="Rekam jejak pelapor"
      subtitle="Laporan lain dari pelapor ini, tanpa laporan yang sedang dibuka"
    >
      <div className="flex items-center gap-4">
        <div>
          <p className="text-3xl font-extrabold text-malam tabular-nums">
            {rate === null ? "-" : `${rate}%`}
          </p>
          <p className="text-xs text-tinta/60">
            diterima dari {nf.format(decided)} yang diputuskan
          </p>
        </div>
        <span className={cn("ml-auto rounded-full px-3 py-1 text-xs font-bold", level.tone)}>
          {level.label}
        </span>
      </div>
      {r.level === "baru" && (
        <p className="mt-2 text-xs text-tinta/55">
          Belum cukup untuk dinilai (perlu minimal {RELIABILITY_MIN_DECIDED} keputusan).
        </p>
      )}
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-malam/[0.06] pt-4 text-sm">
        {(
          [
            ["Laporan lain", r.total],
            ["Diterima", r.accepted],
            ["Ditolak", r.rejected],
            ["Menunggu", r.waiting],
            ["Ditolak karena ganda", r.duplicates],
            ["Mendesak", r.urgent],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2">
            <dt className="text-tinta/60">{label}</dt>
            <dd
              className={cn(
                "font-bold tabular-nums",
                label === "Ditolak karena ganda" && value ? "text-ondel" : "text-malam",
              )}
            >
              {nf.format(value)}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex items-center justify-between gap-3 text-xs text-tinta/55">
        <span>
          {r.firstAt
            ? `Melapor sejak ${r.firstAt.toLocaleDateString("id-ID", { month: "long", year: "numeric" })}`
            : "Belum ada laporan lain"}
        </span>
        <Link
          href={`/admin/members/${r.memberCode}`}
          className="inline-flex items-center gap-1 font-bold text-ondel hover:underline"
        >
          Profil pelapor <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}
