"use client";

import { type ReportListItem, reviewSla } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import { AlarmClock, ArrowRight, CircleCheckBig, Clock, Siren } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { CategoryIcon } from "@/components/report/category-icon";
import { SensitiveBadge } from "@/components/report/status-badge";
import { ListSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { orpc } from "@/lib/api";
import { nf, shortRegion } from "@/lib/format";
import { useReviewRules } from "@/lib/rules";
import { cn } from "@/lib/utils";

/** "40 menit", "3 jam", "2 hari": rough, for deadlines. */
function span(ms: number) {
  const min = Math.max(1, Math.round(Math.abs(ms) / 60_000));
  if (min < 60) return `${min} menit`;
  const h = Math.round(min / 60);
  return h < 48 ? `${h} jam` : `${Math.round(h / 24)} hari`;
}

/** Reports waiting for this officer's decision, most pressing first. */
export function QueueView() {
  const queue = useQuery({ ...orpc.admin.queue.queryOptions(), refetchInterval: 60_000 });
  const d = queue.data;
  const rules = useReviewRules();

  return (
    <>
      <PageHeader
        title="Perlu tindakan"
        subtitle={`Laporan menunggu tinjauan di wilayah Anda.${rules ? ` Tenggat: mendesak ${rules.sla.high} jam, biasa ${rules.sla.normal} jam.` : ""}`}
      />
      {queue.isError ? (
        <ErrorState error={queue.error} onRetry={() => queue.refetch()} />
      ) : !d ? (
        <ListSkeleton label="antrean" count={5} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Tile
              icon={AlarmClock}
              label="Lewat tenggat"
              value={d.counts.late}
              tone={d.counts.late ? "bg-ondel text-white" : "bg-malam/[0.06] text-tinta/60"}
            />
            <Tile
              icon={Siren}
              label="Mendesak menunggu"
              value={d.counts.urgent}
              tone="bg-ondel/10 text-ondel"
            />
            <Tile
              icon={Clock}
              label="Biasa menunggu"
              value={d.counts.normal}
              tone="bg-emas/20 text-[#8a5a00]"
            />
          </div>

          {!d.urgent.length && !d.normal.length ? (
            <Card title="Semua sudah ditinjau" icon={CircleCheckBig}>
              <p className="text-sm text-tinta/60">
                Tidak ada laporan yang menunggu keputusan di wilayah Anda. Laporan baru akan muncul
                di sini.
              </p>
            </Card>
          ) : (
            <>
              {d.urgent.length > 0 && (
                <QueueList title="Mendesak" icon={Siren} items={d.urgent} total={d.counts.urgent} />
              )}
              {d.normal.length > 0 && (
                <QueueList title="Biasa" icon={Clock} items={d.normal} total={d.counts.normal} />
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Clock;
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-3xl bg-white p-5 shadow-[0_20px_50px_-40px_rgba(11,23,54,0.5)] ring-1 ring-malam/[0.07]">
      <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl", tone)}>
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <div>
        <p className="text-3xl font-extrabold text-malam tabular-nums">{nf.format(value)}</p>
        <p className="text-sm text-tinta/60">{label}</p>
      </div>
    </div>
  );
}

function QueueList({
  title,
  icon,
  items,
  total,
}: {
  title: string;
  icon: typeof Clock;
  items: ReportListItem[];
  total: number;
}) {
  return (
    <Card
      title={`${title} (${nf.format(total)})`}
      subtitle="Paling lama menunggu di atas"
      icon={icon}
      flush
      action={
        total > items.length ? (
          <Link href="/admin/reports" className="text-sm font-bold text-ondel hover:underline">
            Lihat semua
          </Link>
        ) : undefined
      }
    >
      <ul className="divide-y divide-malam/[0.06]">
        {items.map((r) => (
          <QueueRow key={r.code} r={r} />
        ))}
      </ul>
    </Card>
  );
}

function QueueRow({ r }: { r: ReportListItem }) {
  const rules = useReviewRules();
  const sla = reviewSla(r.createdAt, r.urgency, new Date(), rules?.sla);
  const left = sla.dueAt.getTime() - Date.now();
  const tone = sla.state === "late" ? "bg-ondel" : sla.state === "soon" ? "bg-emas" : "bg-kelapa";
  const place = [r.districtName, r.cityName].filter(Boolean).map((n) => shortRegion(n as string));
  return (
    <li>
      <Link
        href={`/admin/reports/${r.code}`}
        className="group flex flex-wrap items-center gap-x-5 gap-y-2 px-6 py-4 transition hover:bg-krem/45"
      >
        <CategoryIcon field={r.categoryField} color={r.categoryColor} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="truncate font-bold text-malam group-hover:text-ondel">{r.title}</span>
            {r.sensitive && <SensitiveBadge />}
          </p>
          <p className="mt-0.5 truncate text-xs text-tinta/55">
            <span className="font-mono">{r.code}</span>
            {r.categoryName && ` · ${r.categoryName}`}
            {place.length > 0 && ` · ${place.join(", ")}`} · {r.reporterName}
          </p>
        </div>
        {/* Time used of the review deadline. */}
        <div className="w-full sm:w-56">
          <div className="flex items-baseline justify-between text-xs">
            <span
              className={cn(
                "font-bold",
                sla.state === "late"
                  ? "text-ondel"
                  : sla.state === "soon"
                    ? "text-[#8a5a00]"
                    : "text-[#1d6b4c]",
              )}
            >
              {sla.state === "late" ? `Terlambat ${span(left)}` : `Sisa ${span(left)}`}
            </span>
            <span className="text-tinta/55">
              menunggu {span(Date.now() - r.createdAt.getTime())}
            </span>
          </div>
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-malam/[0.08]">
            <span
              className={cn("block h-full rounded-full", tone)}
              style={{ width: `${Math.min(100, Math.round(sla.ratio * 100))}%` }}
            />
          </span>
        </div>
        <span className="hidden items-center gap-1 text-sm font-bold text-ondel sm:inline-flex">
          Tinjau <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      </Link>
    </li>
  );
}
