"use client";

import type { MemberDashboard } from "@fkdm/shared";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  CircleCheck,
  CircleX,
  Clock,
  FilePlus2,
  IdCard,
  type LucideIcon,
  MapPinned,
  MessageSquare,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMe } from "@/components/member-shell";
import { StatusBadge, UrgentBadge } from "@/components/report/status-badge";
import { MemberHomeSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { orpc } from "@/lib/api";
import { ago, nf, shortRegion } from "@/lib/format";
import { patchStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function greeting() {
  const h = Number(
    new Date().toLocaleString("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Jakarta",
    }),
  );
  return h < 11
    ? "Selamat pagi"
    : h < 15
      ? "Selamat siang"
      : h < 18
        ? "Selamat sore"
        : "Selamat malam";
}

/** Pelapor home: what to do next, how their reports fare, and what happens in their area. */
export function MemberHome() {
  const me = useMe();
  const router = useRouter();
  const data = useQuery({ ...orpc.reports.dashboard.queryOptions(), refetchInterval: 60_000 });
  const d = data.data;

  // Cards open "Laporan saya" with the matching filter (kept in localStorage, clean URL).
  const openReports = (filters: Record<string, string>) => {
    patchStoredFilters("member.reports", { view: "", status: "", urgent: "", q: "", ...filters });
    router.push("/reports");
  };

  if (!d)
    return data.isError ? (
      <ErrorState error={data.error} onRetry={() => data.refetch()} />
    ) : (
      <MemberHomeSkeleton />
    );

  const incomplete = me.biodataMissing.length > 0;
  return (
    <div className="appear space-y-5">
      {/* Greeting and the one main action. */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight text-malam">
            {greeting()}, {me.name.split(" ")[0]}
          </h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-tinta/60">
            <MapPinned className="size-4 text-ondel" aria-hidden="true" />
            {d.regionName ? shortRegion(d.regionName) : "Wilayah belum diatur"}
            <span className="text-tinta/60">·</span>
            {new Date().toLocaleDateString("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "Asia/Jakarta",
            })}
          </p>
        </div>
        {/* "Buat laporan" is already in the header (and the + tab on phones). */}
        {incomplete && (
          <Link
            href="/profile/lengkapi"
            className="inline-flex items-center gap-2 rounded-xl bg-malam px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5"
          >
            <IdCard className="size-4" aria-hidden="true" /> Lengkapi biodata (
            {me.biodataMissing.length} data)
          </Link>
        )}
      </div>

      {/* Own figures. */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icon={CalendarDays}
          tone="bg-malam text-emas"
          label="Laporan bulan ini"
          value={d.counts.thisMonth}
          note={`${nf.format(d.counts.total)} laporan seluruhnya`}
          onClick={() => openReports({})}
        />
        <Stat
          icon={Clock}
          tone="bg-emas/20 text-[#9a6a00]"
          label="Menunggu tinjauan"
          value={d.counts.submitted}
          note="Sedang diperiksa petugas"
          onClick={() => openReports({ status: "submitted" })}
        />
        <Stat
          icon={CircleCheck}
          tone="bg-kelapa/15 text-[#1d6b4c]"
          label="Diterima"
          value={d.counts.accepted}
          note={
            d.acceptedRate !== null
              ? `${d.acceptedRate}% dari yang ditinjau`
              : "Belum ada keputusan"
          }
          onClick={() => openReports({ status: "accepted" })}
        />
        <Stat
          icon={Zap}
          tone="bg-ondel/10 text-ondel"
          label="Mendesak"
          value={d.counts.urgent}
          note="Ditandai prioritas tinggi"
          onClick={() => openReports({ urgent: "1" })}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title="Perlu perhatian Anda" icon={BellRing} className="lg:col-span-2">
          {d.attention.length === 0 ? (
            <Empty
              icon={CircleCheck}
              text="Tidak ada yang perlu ditindaklanjuti."
              hint="Keputusan petugas, komentar baru, dan laporan yang menandai Anda akan muncul di sini."
            />
          ) : (
            <ul className="divide-y divide-malam/[0.06]">
              {d.attention.map((a) => (
                <li key={`${a.kind}-${a.code}-${a.at.toISOString()}`}>
                  <Link
                    href={`/reports/${a.code}`}
                    className="group flex gap-3 rounded-xl px-2 py-3 transition hover:bg-krem/60"
                  >
                    <AttentionIcon kind={a.kind} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-tinta/55">
                        {ATTENTION_LABEL[a.kind]} · {ago(a.at)}
                      </span>
                      <span className="block truncate font-bold text-malam group-hover:text-ondel">
                        {a.title}
                      </span>
                      {a.text && (
                        <span className="mt-0.5 line-clamp-1 text-sm text-tinta/65">{a.text}</span>
                      )}
                    </span>
                    <ArrowRight
                      className="mt-5 size-4 shrink-0 text-tinta/60 transition group-hover:translate-x-0.5 group-hover:text-ondel"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Aktivitas Anda" icon={TrendingUp}>
          <MonthlyBars months={d.monthly} />
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-malam/[0.06] pt-4 text-sm">
            <div>
              <dt className="text-tinta/55">Laporan diterima</dt>
              <dd className="text-lg font-extrabold text-malam">
                {d.acceptedRate !== null ? `${d.acceptedRate}%` : "-"}
              </dd>
            </div>
            <div>
              <dt className="text-tinta/55">Ditolak</dt>
              <dd className="text-lg font-extrabold text-malam">{nf.format(d.counts.rejected)}</dd>
            </div>
          </dl>
        </Panel>

        <Panel
          title={`Laporan terakhir${d.recent.length ? ` (${d.recent.length})` : ""}`}
          icon={FilePlus2}
          className="lg:col-span-2"
          action={
            <Link href="/reports" className="text-sm font-bold text-ondel hover:underline">
              Lihat semua
            </Link>
          }
        >
          {d.recent.length === 0 ? (
            <Empty
              icon={FilePlus2}
              text="Belum ada laporan."
              hint="Laporan pertama Anda akan muncul di sini beserta perkembangannya."
            />
          ) : (
            // Up to 20 latest, about five rows tall; more scroll inside the card with a thin bar,
            // the bottom edge fading while there is more below.
            <div
              className={cn(
                "scroll-quiet -mr-3 max-h-[21rem] overflow-y-auto pr-2",
                d.recent.length > 5 &&
                  "[mask-image:linear-gradient(to_bottom,black_calc(100%-2.5rem),transparent)] pb-6",
              )}
            >
              <ul className="divide-y divide-malam/[0.06]">
                {d.recent.map((r) => (
                  <li key={r.code}>
                    <Link
                      href={`/reports/${r.code}`}
                      className="group flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-2 py-2.5 transition hover:bg-krem/60"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold text-malam group-hover:text-ondel">
                          {r.title}
                        </span>
                        <span className="text-xs text-tinta/55">
                          <span className="font-mono">{r.code}</span>
                          {r.categoryName && ` · ${r.categoryName}`} · {ago(r.createdAt)}
                        </span>
                      </span>
                      {r.urgency === "high" && <UrgentBadge />}
                      <StatusBadge status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>

        <Panel
          title={`Situasi ${d.area.name ? shortRegion(d.area.name) : "wilayah"}`}
          icon={MapPinned}
        >
          <AreaWeek week={d.area.week} lastWeek={d.area.lastWeek} />
          {d.area.topCategories.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-semibold text-tinta/55">Terbanyak 30 hari terakhir</p>
              <ul className="mt-2 space-y-1.5">
                {d.area.topCategories.map((c) => (
                  <li key={c.name} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate text-malam">{c.name}</span>
                    <span className="rounded-full bg-malam/[0.06] px-2 text-xs font-bold tabular-nums text-malam">
                      {nf.format(c.count)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {d.area.summary && (
            <div className="mt-4 rounded-xl bg-krem/60 p-3">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-malam">
                <Sparkles className="size-3.5 text-emas" aria-hidden="true" /> Ringkasan mingguan{" "}
                {shortRegion(d.area.summary.regionName)}
              </p>
              <p className="mt-1 line-clamp-4 text-sm leading-relaxed text-tinta/70">
                {d.area.summary.text}
              </p>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

const ATTENTION_LABEL: Record<MemberDashboard["attention"][number]["kind"], string> = {
  accepted: "Laporan diterima",
  rejected: "Laporan ditolak",
  comment: "Komentar baru",
  tagged: "Anda ditandai",
};

function AttentionIcon({ kind }: { kind: MemberDashboard["attention"][number]["kind"] }) {
  const [Icon, tone] = {
    accepted: [CircleCheck, "bg-kelapa/15 text-[#1d6b4c]"],
    rejected: [CircleX, "bg-ondel/10 text-ondel"],
    comment: [MessageSquare, "bg-malam/[0.07] text-malam"],
    tagged: [UserPlus, "bg-emas/20 text-[#9a6a00]"],
  }[kind] as [typeof CircleCheck, string];
  return (
    <span
      className={cn("mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl", tone)}
    >
      <Icon className="size-4" aria-hidden="true" />
    </span>
  );
}

function Stat({
  icon: Icon,
  tone,
  label,
  value,
  note,
  onClick,
}: {
  icon: typeof Clock;
  tone: string;
  label: string;
  value: number;
  note: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col rounded-2xl bg-white p-4 text-left ring-1 ring-malam/[0.07] transition hover:-translate-y-0.5 hover:ring-malam/20"
    >
      <span className="flex items-center justify-between">
        <span className="text-sm font-semibold text-tinta/65">{label}</span>
        <span className={cn("flex size-8 items-center justify-center rounded-lg", tone)}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </span>
      <span className="mt-2 text-3xl font-extrabold tabular-nums text-malam">
        {nf.format(value)}
      </span>
      <span className="mt-0.5 text-xs text-tinta/60">{note}</span>
    </button>
  );
}

/** Dashboard panel: the shared card, so its title bar matches every other card. */
function Panel({
  title,
  icon,
  action,
  className,
  children,
}: {
  title: string;
  icon: LucideIcon;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card title={title} icon={icon} action={action} className={cn("min-w-0", className)}>
      {children}
    </Card>
  );
}

function Empty({ icon: Icon, text, hint }: { icon: typeof Clock; text: string; hint: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-krem/50 p-4">
      <Icon className="mt-0.5 size-5 shrink-0 text-kelapa" aria-hidden="true" />
      <div>
        <p className="font-bold text-malam">{text}</p>
        <p className="mt-0.5 text-sm text-tinta/60">{hint}</p>
      </div>
    </div>
  );
}

/** Own reports per month as small bars; the current month is highlighted. */
function MonthlyBars({ months }: { months: MemberDashboard["monthly"] }) {
  const max = Math.max(1, ...months.map((m) => m.count));
  return (
    <figure>
      <figcaption className="text-xs font-semibold text-tinta/55">Laporan per bulan</figcaption>
      <div
        className="mt-3 flex h-28 items-end gap-2"
        role="img"
        aria-label={months.map((m) => `${m.month}: ${m.count}`).join(", ")}
      >
        {months.map((m, i) => {
          const last = i === months.length - 1;
          return (
            <div
              key={m.month}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
            >
              <span className="text-xs font-bold tabular-nums text-malam">{m.count || ""}</span>
              <span
                className={cn("w-full rounded-t-md", last ? "bg-emas" : "bg-malam/15")}
                style={{ height: `${Math.max(4, (m.count / max) * 100)}%` }}
              />
              <span className="text-xs text-tinta/60">
                {MONTHS[Number(m.month.slice(5, 7)) - 1]}
              </span>
            </div>
          );
        })}
      </div>
    </figure>
  );
}

/** Reports in the area this week, with the change from the week before. */
function AreaWeek({ week, lastWeek }: { week: number; lastWeek: number }) {
  const diff = week - lastWeek;
  const Trend = diff > 0 ? TrendingUp : TrendingDown;
  return (
    <div className="flex items-end justify-between gap-3">
      <div>
        <p className="text-xs font-semibold text-tinta/55">Laporan 7 hari terakhir</p>
        <p className="text-3xl font-extrabold tabular-nums text-malam">{nf.format(week)}</p>
      </div>
      {diff !== 0 && (
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold",
            diff > 0 ? "bg-ondel/10 text-ondel" : "bg-kelapa/15 text-[#1d6b4c]",
          )}
        >
          <Trend className="size-3.5" aria-hidden="true" /> {diff > 0 ? "+" : ""}
          {nf.format(diff)} dari minggu lalu
        </span>
      )}
    </div>
  );
}
