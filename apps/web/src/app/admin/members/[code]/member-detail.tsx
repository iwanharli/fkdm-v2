"use client";

import { isPlaceholderEmail } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarDays,
  ChartColumn,
  FileText,
  LogIn,
  Mail,
  MapPin,
  Medal,
  Phone,
  Tags,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EmailLabel } from "@/components/account/email-label";
import { RankedBars, TrendChart } from "@/components/admin/charts";
import { ExportLink } from "@/components/admin/export-link";
import { PageHeader } from "@/components/admin/page-header";
import { CategoryIcon } from "@/components/report/category-icon";
import { StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { MemberDetailSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { errorKind } from "@/lib/errors";
import { ago, initials, nf, shortRegion } from "@/lib/format";
import { patchStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { FILTER_KEYS } from "../../reports/filter-chips";

const GENDER = { male: "Laki-laki", female: "Perempuan" } as const;
const day = (d: Date) =>
  d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

export function MemberDetailView() {
  const { code } = useParams<{ code: string }>();
  const member = useQuery({
    ...orpc.admin.members.get.queryOptions({ input: { code } }),
    retry: false,
  });
  const m = member.data;
  const reports = useQuery({
    ...orpc.admin.reports.list.queryOptions({
      input: { reporterId: m?.id, days: null, page: 1, pageSize: 8, sort: "createdAt", desc: true },
    }),
    enabled: !!m,
  });

  const header = (
    <PageHeader
      title="Detail pelapor"
      subtitle={
        <Link href="/admin/members" className="inline-flex items-center gap-1 hover:text-ondel">
          <ArrowLeft className="size-3.5" aria-hidden="true" /> Semua pelapor
        </Link>
      }
      actions={
        m && m.stats.reports > 0 ? (
          <ExportLink
            dataset="reports"
            label="Ekspor laporan"
            // Only this pelapor's reports: other report filters are cleared.
            prepare={() =>
              patchStoredFilters("admin.reports", {
                ...Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])),
                reporter: m.id,
                reporterName: m.name,
              })
            }
          />
        ) : undefined
      }
    />
  );
  if (member.isError && errorKind(member.error) !== "notFound")
    return (
      <>
        {header}
        <ErrorState error={member.error} onRetry={() => member.refetch()} />
      </>
    );
  if (member.isError)
    return (
      <>
        {header}
        <ErrorState
          error={member.error}
          title="Pelapor tidak ditemukan"
          message="Pelapor ini tidak ada atau berada di luar wilayah tugas Anda."
          back={{ href: "/admin/members", label: "Ke daftar pelapor" }}
        />
      </>
    );
  if (!m)
    return (
      <>
        {header}
        <MemberDetailSkeleton />
      </>
    );

  const s = m.stats;
  const tiles = [
    {
      label: "Laporan",
      value: s.reports,
      note: s.firstReportAt ? `sejak ${day(s.firstReportAt)}` : "belum ada",
    },
    {
      label: "Diterima",
      value: s.accepted,
      note: `${pct(s.accepted, s.reports)}% dari laporan`,
      tone: "text-[#1d6b4c]",
    },
    {
      label: "Ditolak",
      value: s.rejected,
      note: `${pct(s.rejected, s.reports)}% dari laporan`,
      tone: "text-ondel",
    },
    { label: "Menunggu", value: s.submitted, note: "belum ditinjau" },
    { label: "Mendesak", value: s.urgent, note: `${pct(s.urgent, s.reports)}% dari laporan` },
    { label: "Ditandai", value: s.tagged, note: "laporan orang lain" },
  ];

  return (
    <>
      {header}
      <section className="mb-6 overflow-hidden rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
        <div className="flex flex-wrap items-center gap-5 p-6">
          <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-malam text-xl font-extrabold text-emas">
            {initials(m.name)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-extrabold tracking-tight text-malam">{m.name}</h2>
              <span className="rounded-md bg-malam/[0.06] px-2 py-0.5 font-mono text-xs font-semibold text-malam">
                {m.code}
              </span>
              {m.status === "suspended" && (
                <span className="rounded-full bg-ondel/10 px-2.5 py-0.5 text-xs font-bold text-ondel">
                  Nonaktif
                </span>
              )}
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-tinta/65">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4 text-tinta/70" aria-hidden="true" />
                {m.regionPath.length
                  ? m.regionPath.map((r) => shortRegion(r.name)).join(" › ")
                  : "Tanpa wilayah"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4 text-tinta/70" aria-hidden="true" /> Bergabung{" "}
                {day(m.joinedAt)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <LogIn className="size-4 text-tinta/70" aria-hidden="true" />
                {m.lastSignInAt
                  ? `Terakhir masuk ${ago(m.lastSignInAt)}`
                  : "Belum pernah masuk di v2"}
              </span>
              {m.gender && <span>{GENDER[m.gender]}</span>}
            </p>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
              {isPlaceholderEmail(m.email) ? (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="size-4 text-tinta/70" aria-hidden="true" />
                  <EmailLabel email={m.email} />
                </span>
              ) : (
                <a
                  href={`mailto:${m.email}`}
                  className="inline-flex items-center gap-1.5 text-malam hover:text-ondel"
                >
                  <Mail className="size-4 text-tinta/70" aria-hidden="true" /> {m.email}
                </a>
              )}
              {m.phone && (
                <a
                  href={`tel:${m.phone}`}
                  className="inline-flex items-center gap-1.5 text-malam hover:text-ondel"
                >
                  <Phone className="size-4 text-tinta/70" aria-hidden="true" /> {m.phone}
                </a>
              )}
            </p>
          </div>
          <div className="rounded-2xl bg-krem/70 px-5 py-4 text-center">
            <p className="text-xs font-semibold text-tinta/65">Peringkat sepanjang waktu</p>
            {m.rank ? (
              <p className="mt-1 inline-flex items-center gap-1.5 text-2xl font-extrabold text-malam tabular-nums">
                {m.rank <= 3 && <Medal className="size-6 text-[#d4a017]" aria-hidden="true" />}#
                {m.rank}
                <span className="text-sm font-semibold text-tinta/70">
                  dari {nf.format(m.rankOf)}
                </span>
              </p>
            ) : (
              <p className="mt-1 text-sm font-semibold text-tinta/65">Belum ada laporan</p>
            )}
          </div>
        </div>
        <dl className="grid grid-cols-2 border-t border-malam/[0.06] bg-krem/30 sm:grid-cols-3 xl:grid-cols-6">
          {tiles.map((t) => (
            <div key={t.label} className="border-malam/[0.06] px-6 py-4 not-last:border-r">
              <dt className="text-xs font-semibold text-tinta/65">{t.label}</dt>
              <dd className={cn("text-2xl font-extrabold text-malam tabular-nums", t.tone)}>
                {nf.format(t.value)}
              </dd>
              <dd className="text-xs text-tinta/70">{t.note}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mb-6 grid gap-6 xl:grid-cols-[7fr_5fr]">
        <Card icon={ChartColumn} title="Laporan per bulan" subtitle="12 bulan terakhir">
          <TrendChart
            trend={{
              bucket: "month",
              points: m.monthly.map((x) => ({ start: `${x.month}-01`, count: x.count })),
            }}
            variant="bar"
          />
        </Card>
        <Card icon={Tags} title="Bidang laporan" subtitle="Sepanjang waktu">
          <RankedBars
            rows={m.fields.map((f) => ({ ...f, code: f.name }))}
            withSwatch
            empty={!s.reports}
          />
        </Card>
      </div>

      <Card
        icon={FileText}
        title="Laporan terbaru"
        flush
        action={
          s.reports > 0 && (
            <Link
              href="/admin/reports"
              onClick={() =>
                patchStoredFilters("admin.reports", { reporter: m.id, reporterName: m.name })
              }
              className="text-sm font-bold text-ondel hover:underline"
            >
              Lihat semua di Laporan
            </Link>
          )
        }
      >
        {!reports.data ? (
          <div className="flex h-32 items-center justify-center text-malam/60">
            <Spinner className="size-6" />
          </div>
        ) : !reports.data.items.length ? (
          <p className="px-6 py-10 text-center text-sm text-tinta/65">Belum ada laporan.</p>
        ) : (
          <ul className="divide-y divide-malam/[0.06]">
            {reports.data.items.map((r) => (
              <li key={r.code}>
                <Link
                  href={`/admin/reports/${r.code}`}
                  className="group flex items-center gap-3.5 px-5 py-3 transition hover:bg-krem/45"
                >
                  <CategoryIcon field={r.categoryField} color={r.categoryColor} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-malam group-hover:text-ondel">
                      {r.title}
                    </span>
                    <span className="block truncate text-xs text-tinta/65">
                      <span className="font-mono">{r.code}</span> · {shortRegion(r.regionName)}
                      {r.categoryName && ` · ${r.categoryName}`}
                    </span>
                  </span>
                  {r.urgency === "high" && <UrgentBadge />}
                  <StatusBadge status={r.status} />
                  <span className="w-28 shrink-0 text-right text-xs text-tinta/70">
                    {ago(r.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
