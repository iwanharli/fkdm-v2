"use client";

import type { IssueCard } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ChevronRight,
  Clock,
  Layers,
  MapPin,
  Search,
  Siren,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GlobalFilters, useGlobalFilters } from "@/components/admin/global-filters";
import { PageHeader } from "@/components/admin/page-header";
import { SummariesSkeleton } from "@/components/skeletons";
import { Dialog } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass } from "@/components/ui/form";
import { PagerBar } from "@/components/ui/pagination";
import { orpc } from "@/lib/api";
import { nf } from "@/lib/format";
import { useStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";

type Kind = IssueCard["kind"];

const KINDS: { value: Kind; label: string }[] = [
  { value: "gangguan", label: "Perlu perhatian" },
  { value: "kegiatan", label: "Kegiatan" },
  { value: "rutin", label: "Pemantauan rutin" },
];

/** Card edge and badge by level (problems) or kind (the rest). */
const TONE = {
  tinggi: {
    edge: "#f47230",
    badge: "bg-[#f47230]/12 text-[#c2521b] ring-[#f47230]/40",
    label: "Tinggi",
    bars: 3,
  },
  sedang: {
    edge: "#f8b52c",
    badge: "bg-[#f8b52c]/15 text-[#9a6a00] ring-[#f8b52c]/50",
    label: "Sedang",
    bars: 2,
  },
  rendah: {
    edge: "#8a93a6",
    badge: "bg-malam/[0.05] text-tinta/80 ring-malam/15",
    label: "Rendah",
    bars: 1,
  },
  kegiatan: { edge: "#3d7bf0", badge: "", label: "", bars: 0 },
  rutin: { edge: "#c3c8d4", badge: "", label: "", bars: 0 },
} as const;

const dateShort = (d: Date | string) =>
  new Date(d).toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

/** "3 jam", "2 hari" */
const duration = (hours: number) =>
  hours < 1
    ? "< 1 jam"
    : hours < 48
      ? `${Math.round(hours)} jam`
      : `${Math.round(hours / 24)} hari`;

/**
 * Issues: reports about the same matter grouped by the system and named by AI, for the top bar's
 * region and period. Problems first, by level; activities and routine patrols on their own tabs.
 */
export function IssuesView() {
  const filters = useGlobalFilters();
  const { get, set } = useStoredFilters("admin.issues");
  const [q, setQ] = useState(get("q"));
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the typed text should restart the timer
  useEffect(() => {
    const t = setTimeout(() => q !== get("q") && set({ q }), 350);
    return () => clearTimeout(t);
  }, [q]);
  const kind = (KINDS.some((k) => k.value === get("kind")) ? get("kind") : "gangguan") as Kind;
  const page = Math.max(1, Number(get("page")) || 1);
  const pageSize = Number(get("size")) || 20;
  const list = useQuery({
    ...orpc.admin.issues.list.queryOptions({
      input: { ...filters.query, kind, q: get("q") || undefined, page, pageSize },
    }),
    placeholderData: keepPreviousData,
  });
  const data = list.data;
  const [open, setOpen] = useState<IssueCard | null>(null);

  return (
    <>
      <PageHeader
        title="Klasifikasi isu"
        subtitle="Laporan yang membahas hal sama dikelompokkan menjadi isu, diperbarui otomatis"
        actions={<GlobalFilters />}
      />

      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl bg-white p-3 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
          <fieldset className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-krem/70 p-1 [scrollbar-width:none]">
            <legend className="sr-only">Jenis isu</legend>
            {KINDS.map((k) => (
              <button
                key={k.value}
                type="button"
                aria-pressed={kind === k.value}
                onClick={() => set({ kind: k.value === "gangguan" ? "" : k.value })}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold whitespace-nowrap transition",
                  kind === k.value
                    ? "bg-malam text-white shadow-sm"
                    : "text-malam/75 hover:text-malam",
                )}
              >
                {k.label}
                {data && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-xs tabular-nums",
                      kind === k.value ? "bg-white/15" : "bg-malam/[0.06]",
                    )}
                  >
                    {nf.format(data.counts[k.value])}
                  </span>
                )}
              </button>
            ))}
          </fieldset>
          <label className="relative block min-w-56 flex-1">
            <span className="sr-only">Cari isu</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-tinta/70"
              aria-hidden="true"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari judul, kata kunci, atau aspek"
              className={cn(inputClass, "py-2.5 pl-10 text-sm")}
            />
          </label>
        </div>

        {!data ? (
          list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : (
            <SummariesSkeleton />
          )
        ) : !data.items.length ? (
          <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-2xl bg-white px-6 text-center ring-1 ring-malam/[0.07]">
            <Layers className="size-9 text-tinta/70" aria-hidden="true" />
            <p className="font-bold text-malam">Belum ada isu</p>
            <p className="max-w-md text-sm text-tinta/65">
              Isu muncul bila ada dua laporan atau lebih yang membahas hal sama di periode dan
              wilayah ini. Coba perluas periode di atas.
            </p>
          </div>
        ) : (
          <>
            <ol
              className={cn(
                "appear space-y-3 transition-opacity",
                list.isPlaceholderData && "opacity-60",
              )}
            >
              {data.items.map((issue, i) => (
                <IssueItem
                  key={issue.id}
                  issue={issue}
                  rank={(data.page - 1) * data.pageSize + i + 1}
                  onOpen={() => setOpen(issue)}
                />
              ))}
            </ol>
            <PagerBar
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              onPageChange={(p) => set({ page: String(p) })}
              onPageSizeChange={(n) => set({ size: String(n) })}
              sizes={[20, 50]}
              noun="isu"
              loading={list.isPlaceholderData}
            />
          </>
        )}
      </div>

      {open && <IssueReports issue={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function IssueItem({
  issue: s,
  rank,
  onOpen,
}: {
  issue: IssueCard;
  rank: number;
  onOpen: () => void;
}) {
  const tone = TONE[s.level ?? (s.kind === "gangguan" ? "rendah" : s.kind)];
  const max = Math.max(1, ...s.daily);
  const reviewed = s.count - s.waiting > 0;
  return (
    <li
      className="grid gap-4 rounded-2xl bg-white p-5 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07] lg:grid-cols-[minmax(0,1fr)_16rem]"
      style={{ borderLeft: `4px solid ${tone.edge}` }}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "grid size-7 place-items-center rounded-lg text-xs font-extrabold",
              rank <= 3 ? "bg-malam text-emas" : "bg-malam/[0.06] text-tinta/80",
            )}
          >
            {rank}
          </span>
          {s.isNew && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#7a3fe0]/10 px-2.5 py-0.5 text-xs font-extrabold text-[#6a35c9]">
              <Sparkles className="size-3.5" aria-hidden="true" /> Baru
            </span>
          )}
          {s.level && (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-extrabold ring-1",
                tone.badge,
              )}
            >
              <span className="flex items-end gap-px" aria-hidden="true">
                {[1, 2, 3].map((b) => (
                  <span
                    key={b}
                    className={cn("w-1 rounded-sm bg-current", b > tone.bars && "opacity-25")}
                    style={{ height: 4 + b * 3 }}
                  />
                ))}
              </span>
              {tone.label}
            </span>
          )}
          {s.field && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-malam ring-1 ring-malam/15">
              <span
                className="size-2 rounded-full"
                style={{ background: s.fieldColor ?? "#8a93a6" }}
                aria-hidden="true"
              />
              {s.field}
            </span>
          )}
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold",
              reviewed ? "bg-[#2fc28a]/12 text-[#0e8a5f]" : "bg-[#f8b52c]/15 text-[#9a6a00]",
            )}
          >
            <Clock className="size-3.5" aria-hidden="true" />
            {reviewed && s.medianHours !== null
              ? `Ditinjau · ${duration(s.medianHours)}`
              : "Belum ditinjau"}
          </span>
          <span className="ml-auto text-xs text-tinta/60">
            {dateShort(s.firstAt)} s.d. {dateShort(s.lastAt)}
          </span>
        </div>

        <h2 className="mt-2.5 text-lg leading-snug font-extrabold text-balance text-malam">
          {s.title}
        </h2>
        {s.summary && <p className="mt-1.5 text-sm leading-relaxed text-tinta/85">{s.summary}</p>}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {s.place && (
            <Chip className="bg-[#2fc28a]/12 text-[#0e8a5f]">
              <MapPin className="size-3.5" aria-hidden="true" /> {s.place}
            </Chip>
          )}
          {s.actors.length > 0 && (
            <Chip className="bg-[#eaf1ff] text-[#1d4fd7]">
              <Users className="size-3.5" aria-hidden="true" /> {s.actors.join(" · ")}
            </Chip>
          )}
          {s.aspects.map((a) => (
            <Chip key={a} className="bg-[#7a3fe0]/10 text-[#6a35c9]">
              <Tag className="size-3.5" aria-hidden="true" /> {a}
            </Chip>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {s.keywords.map((k) => (
            <span key={k} className="rounded-md bg-malam/[0.05] px-2 py-0.5 text-xs text-tinta/70">
              {k}
            </span>
          ))}
          {s.categories.map((c) => (
            <span
              key={c}
              className="rounded-md px-2 py-0.5 text-xs text-tinta/70 ring-1 ring-malam/10"
            >
              {c}
            </span>
          ))}
          <span className="ml-auto flex items-center gap-3 text-xs font-semibold">
            {s.urgent > 0 && (
              <span className="inline-flex items-center gap-1 text-ondel">
                <Siren className="size-3.5" aria-hidden="true" /> {s.urgent} mendesak
              </span>
            )}
            {s.waiting > 0 && (
              <span className="inline-flex items-center gap-1.5 text-tinta/75">
                <span className="size-2 rounded-full bg-emas" aria-hidden="true" />
                {nf.format(s.waiting)} menunggu tinjauan
              </span>
            )}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpen}
        aria-label={`Lihat ${s.count} laporan isu ${s.title}`}
        className="group rounded-2xl bg-krem/50 p-4 text-left ring-1 ring-malam/[0.05] transition hover:ring-malam/20"
      >
        <span className="flex items-baseline gap-2">
          <span className="text-3xl font-extrabold tabular-nums text-malam">
            {nf.format(s.count)}
          </span>
          <span className="text-xs text-tinta/65">
            laporan{s.total > s.count ? ` dari ${nf.format(s.total)}` : ""}
          </span>
          <ChevronRight
            className="ml-auto size-4 self-center text-tinta/50 transition group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
        <span className="mt-3 flex h-12 items-end gap-0.5" aria-hidden="true">
          {s.daily.map((n, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed slices of the period
              key={i}
              className={cn("flex-1 rounded-t-sm", n ? "bg-[#3d7bf0]/80" : "bg-malam/10")}
              style={{ height: n ? `${Math.max(12, (n / max) * 100)}%` : 2 }}
            />
          ))}
        </span>
        <span
          className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-emas/70"
          aria-hidden="true"
        >
          <span className="bg-[#2fc28a]" style={{ width: `${(s.accepted / s.count) * 100}%` }} />
        </span>
        <span className="mt-1.5 flex justify-between text-xs text-tinta/70">
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-sm bg-[#2fc28a]" aria-hidden="true" /> Diterima{" "}
            {nf.format(s.accepted)}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-sm bg-emas" aria-hidden="true" /> Menunggu{" "}
            {nf.format(s.waiting)}
          </span>
        </span>
      </button>
    </li>
  );
}

function Chip({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
        className,
      )}
    >
      {children}
    </span>
  );
}

function IssueReports({ issue, onClose }: { issue: IssueCard; onClose: () => void }) {
  const filters = useGlobalFilters();
  const list = useQuery(
    orpc.admin.issues.reports.queryOptions({ input: { ...filters.query, issueId: issue.id } }),
  );
  return (
    <Dialog
      open
      onClose={onClose}
      title={issue.title}
      description={issue.summary ?? undefined}
      size="lg"
    >
      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data ? (
        <SummariesSkeleton />
      ) : (
        <ul className="divide-y divide-malam/[0.06]">
          {list.data.map((r) => (
            <li key={r.code}>
              <Link
                href={`/admin/reports/${r.code}`}
                className="flex items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-malam/[0.03]"
              >
                <span className="rounded-md bg-[#eaf1ff] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#1d4fd7]">
                  {r.code}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-malam">{r.title}</span>
                  <span className="text-xs text-tinta/65">
                    {r.place ?? "-"} · {dateShort(r.createdAt)} ·{" "}
                    {r.status === "submitted" ? "Menunggu" : "Diterima"}
                    {r.urgency === "high" && <b className="text-ondel"> · Mendesak</b>}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
