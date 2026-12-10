"use client";

import type { Analysis, WeeklyAnalysis, WeeklySummary } from "@fkdm/shared";
import {
  ArrowDownRight,
  ArrowUpRight,
  type Bot,
  Building2,
  CircleAlert,
  Clock,
  Gauge,
  Lightbulb,
  MapPin,
  Radar,
  Repeat,
  ShieldAlert,
  Siren,
  TextSearch,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { nf } from "@/lib/format";
import { patchStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";

/** "19 Jan s.d. 25 Jan 2026" */
export function weekLabel(start: string, end: string) {
  const f = (d: string, year: boolean) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
      ...(year ? { year: "numeric" } : {}),
    });
  return `${f(start, false)} s.d. ${f(end, true)}`;
}

export function SourceBadge({ provider, dark = false }: { provider: string; dark?: boolean }) {
  const ai = provider !== "template";
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-bold",
        dark
          ? ai
            ? "bg-emas text-malam"
            : "bg-white/10 text-white/70"
          : ai
            ? "bg-emas/20 text-malam"
            : "bg-malam/[0.06] text-tinta/70",
      )}
      title={
        ai
          ? `Ditulis AI (${provider.split(":")[1] ?? provider})`
          : "Disusun otomatis dari data, tanpa AI"
      }
    >
      {ai ? "Ditulis AI" : "Ringkasan otomatis"}
    </span>
  );
}

/** Total with its change against the week before, the urgent count and the top phrases. */
export function FactsRow({
  facts,
  dark = false,
}: {
  facts: NonNullable<WeeklySummary["facts"]>;
  dark?: boolean;
}) {
  const change = facts.changePercent;
  const muted = dark ? "text-white/70" : "text-tinta/65";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <span className="font-extrabold tabular-nums">
        {nf.format(facts.total)} <span className={cn("font-normal", muted)}>laporan</span>
      </span>
      {change !== null && change !== 0 && (
        <span
          className={cn(
            "inline-flex items-center gap-0.5 font-bold",
            change > 0 ? "text-ondel" : "text-[#1d6b4c]",
          )}
        >
          {change > 0 ? (
            <ArrowUpRight className="size-4" aria-hidden="true" />
          ) : (
            <ArrowDownRight className="size-4" aria-hidden="true" />
          )}
          {String(Math.abs(change)).replace(".", ",")}%
          <span className={cn("font-normal", muted)}>&nbsp;dari pekan lalu</span>
        </span>
      )}
      {facts.urgent > 0 && (
        <span className="inline-flex items-center gap-1 font-bold text-ondel">
          <Siren className="size-4" aria-hidden="true" /> {facts.urgent} mendesak
        </span>
      )}
      {facts.keywords.slice(0, 4).map((k) => (
        <span
          key={k}
          className={cn(
            "rounded-full px-2 py-0.5 text-xs",
            dark ? "bg-white/10 text-white/80" : "bg-krem text-tinta/75",
          )}
        >
          {k}
        </span>
      ))}
    </div>
  );
}

const LEVEL: Record<WeeklyAnalysis["level"], { label: string; tone: string }> = {
  normal: { label: "Normal", tone: "bg-[#2fc28a] text-malam" },
  waspada: { label: "Waspada", tone: "bg-[#f8b52c] text-malam" },
  siaga: { label: "Siaga", tone: "bg-[#f47230] text-white" },
  awas: { label: "Awas", tone: "bg-[#d62839] text-white" },
};

export function LevelBadge({ level }: { level: WeeklyAnalysis["level"] }) {
  const l = LEVEL[level];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold",
        l.tone,
      )}
    >
      <ShieldAlert className="size-3.5" aria-hidden="true" /> {l.label}
    </span>
  );
}

/** Every section of one week's analysis, for the weekly summaries page. */
const FOLLOW_UP: Record<WeeklyAnalysis["followUp"][number]["status"], string> = {
  membaik: "bg-[#2fc28a]/12 text-[#0e8a5f]",
  selesai: "bg-[#2fc28a]/12 text-[#0e8a5f]",
  tetap: "bg-malam/[0.06] text-tinta/80",
  memburuk: "bg-ondel/10 text-ondel",
};

/** Report codes behind a statement, each opening the report. */
function Codes({ codes }: { codes: string[] }) {
  if (!codes.length) return null;
  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-tinta/65">
      Bukti:
      {codes.map((c) => (
        <Link
          key={c}
          href={`/admin/reports/${c}`}
          className="rounded-md bg-[#eaf1ff] px-1.5 py-0.5 font-mono font-semibold text-[#1d4fd7] hover:underline"
        >
          {c}
        </Link>
      ))}
    </p>
  );
}

export function AnalysisDetail({ a }: { a: WeeklyAnalysis }) {
  const block = (icon: typeof Bot, title: string, body: React.ReactNode) => {
    const Icon = icon;
    return (
      <div className="rounded-2xl bg-krem/50 p-4 ring-1 ring-malam/[0.05]">
        <p className="mb-1.5 flex items-center gap-1.5 text-sm font-extrabold text-malam">
          <Icon className="size-4 text-[#b07a00]" aria-hidden="true" /> {title}
        </p>
        <div className="text-sm leading-relaxed text-tinta/85">{body}</div>
      </div>
    );
  };
  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-start gap-3 rounded-2xl bg-malam p-4 text-white">
        <LevelBadge level={a.level} />
        <div className="min-w-0 flex-1">
          <p className="font-extrabold">{a.headline}</p>
          <p className="mt-1 text-sm text-white/75">{a.levelReason}</p>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {block(TrendingUp, "Tren", a.trend)}
        {block(Clock, "Pola waktu", a.timing)}
        {block(Gauge, "Kinerja tinjauan", a.response)}
        {a.signals.length > 0 &&
          block(
            Radar,
            "Sinyal dini",
            <ul className="list-disc space-y-1 pl-4">
              {a.signals.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>,
          )}
      </div>
      {a.issues.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-extrabold text-malam">Isu menonjol</p>
          <div className="grid gap-3 md:grid-cols-2">
            {a.issues.map((x) => (
              <div key={x.title} className="rounded-2xl p-4 ring-1 ring-malam/[0.08]">
                <p className="font-bold text-malam">{x.title}</p>
                <p className="mt-1 text-sm text-tinta/80">{x.detail}</p>
                <p className="mt-2 inline-block rounded-lg bg-[#eaf1ff] px-2 py-1 text-xs font-semibold text-[#1d4fd7]">
                  {x.evidence}
                </p>
                <Codes codes={x.codes} />
              </div>
            ))}
          </div>
        </div>
      )}
      {a.regions.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-extrabold text-malam">Wilayah yang perlu perhatian</p>
          <ul className="grid gap-2 md:grid-cols-2">
            {a.regions.map((r) => (
              <li key={r.name} className="flex gap-2.5 rounded-xl bg-krem/40 p-3 text-sm">
                <MapPin className="mt-0.5 size-4 shrink-0 text-ondel" aria-hidden="true" />
                <span>
                  <b className="text-malam">{r.name}</b>
                  <span className="text-tinta/75"> · {r.note}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {a.followUp.length > 0 && (
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-malam">
            <Repeat className="size-4 text-[#b07a00]" aria-hidden="true" /> Tindak lanjut pekan lalu
          </p>
          <ul className="grid gap-2 md:grid-cols-2">
            {a.followUp.map((f) => (
              <li key={f.item} className="rounded-xl p-3 text-sm ring-1 ring-malam/[0.08]">
                <span
                  className={cn(
                    "mb-1 inline-block rounded-full px-2 py-0.5 text-xs font-extrabold capitalize",
                    FOLLOW_UP[f.status],
                  )}
                >
                  {f.status}
                </span>
                <p className="font-semibold text-malam">{f.item}</p>
                <p className="mt-0.5 text-tinta/75">{f.note}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="rounded-2xl bg-emas/10 p-4 ring-1 ring-emas/30">
        <p className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-malam">
          <Lightbulb className="size-4 text-[#b07a00]" aria-hidden="true" /> Rekomendasi tindak
          lanjut
        </p>
        <ol className="space-y-2.5 text-sm text-tinta/85">
          {a.actions.length
            ? a.actions.map((x, i) => (
                <li key={x.action} className="flex gap-2.5">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-malam text-[11px] font-bold text-emas">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p>{x.action}</p>
                    {(x.owner || x.location) && (
                      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-tinta/70">
                        {x.owner && (
                          <span className="inline-flex items-center gap-1 font-semibold text-malam">
                            <Building2 className="size-3.5" aria-hidden="true" /> {x.owner}
                          </span>
                        )}
                        {x.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5" aria-hidden="true" /> {x.location}
                          </span>
                        )}
                      </p>
                    )}
                    <Codes codes={x.evidence} />
                  </div>
                </li>
              ))
            : a.recommendations.map((r, i) => (
                <li key={r} className="flex gap-2.5">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-malam text-[11px] font-bold text-emas">
                    {i + 1}
                  </span>
                  {r}
                </li>
              ))}
        </ol>
      </div>
      {a.unknownNumbers.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-[#f8b52c]/12 px-4 py-2.5 text-xs text-[#8a5a00]">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Angka berikut di teks AI tidak ditemukan di data hitungan sistem, periksa sebelum dikutip:{" "}
          {a.unknownNumbers.join(", ")}.
        </p>
      )}
    </div>
  );
}

export function KeywordsCard({ keywords }: { keywords: Analysis["keywords"] }) {
  const max = Math.max(1, ...keywords.map((k) => k.count));
  const min = Math.min(max, ...keywords.map((k) => k.count));
  // Alphabetical, so size alone shows what is frequent and the eye is not led by position.
  const sorted = [...keywords].sort((a, b) => a.phrase.localeCompare(b.phrase));
  return (
    <Card
      icon={TextSearch}
      title="Kata kunci"
      subtitle="Frasa yang paling sering muncul di judul dan uraian laporan (sampel 500 laporan terbaru). Klik untuk melihat laporannya."
    >
      {!keywords.length ? (
        <p className="py-6 text-center text-sm text-tinta/65">
          Belum ada frasa yang muncul di lebih dari satu laporan pada periode ini.
        </p>
      ) : (
        <ul className="flex flex-wrap items-center gap-2">
          {sorted.map((k) => {
            const w = max === min ? 0.5 : (k.count - min) / (max - min);
            return (
              <li key={k.phrase}>
                <Link
                  href="/admin/reports"
                  onClick={() => patchStoredFilters("admin.reports", { q: k.phrase })}
                  title={`${k.count} laporan`}
                  style={{ fontSize: `${0.8 + w * 0.75}rem` }}
                  className="group inline-flex items-center gap-1.5 rounded-full bg-krem/70 px-3 py-1 font-semibold text-malam ring-1 ring-transparent transition hover:bg-white hover:ring-malam/20"
                >
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ background: k.color ?? "#b8bcc6" }}
                    aria-hidden="true"
                  />
                  {k.phrase}
                  <span className="text-xs font-normal text-tinta/70 tabular-nums">{k.count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
