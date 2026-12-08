"use client";

import type { Analysis, WeeklySummary } from "@fkdm/shared";
import { ArrowDownRight, ArrowUpRight, Bot, History, Siren, TextSearch } from "lucide-react";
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
            : "bg-malam/[0.06] text-tinta/60",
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
  const muted = dark ? "text-white/55" : "text-tinta/55";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <span className="font-extrabold tabular-nums">
        {nf.format(facts.total)} <span className={cn("font-normal", muted)}>laporan</span>
      </span>
      {change !== null && change !== 0 && (
        <span
          className={cn(
            "inline-flex items-center gap-0.5 font-bold",
            change > 0 ? "text-ondel" : "text-kelapa",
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

export function AiCard({ summary }: { summary: Analysis["aiSummary"] }) {
  return (
    <section className="flex flex-col rounded-2xl bg-malam p-6 text-white shadow-[0_8px_24px_-12px_rgba(11,31,69,0.6)]">
      <div className="flex items-start justify-between gap-3">
        <h3 className="flex items-center gap-2 font-extrabold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-emas text-malam">
            <Bot className="size-5" aria-hidden="true" />
          </span>
          Ringkasan mingguan
        </h3>
        <Link
          href="/admin/analysis/ringkasan"
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white/75 ring-1 ring-white/15 transition hover:bg-white/10 hover:text-white"
        >
          <History className="size-3.5" aria-hidden="true" /> Riwayat
        </Link>
      </div>
      {summary ? (
        <>
          <p className="mt-3 flex items-center gap-2 text-xs text-white/55">
            Pekan {weekLabel(summary.weekStart, summary.weekEnd)}{" "}
            <SourceBadge provider={summary.provider} dark />
          </p>
          <p className="mt-4 mb-5 border-l-2 border-emas pl-4 text-sm leading-relaxed whitespace-pre-wrap text-white/85">
            {summary.summary}
          </p>
          {summary.facts && (
            <div className="mt-auto border-t border-white/10 pt-4">
              <FactsRow facts={summary.facts} dark />
            </div>
          )}
        </>
      ) : (
        <p className="mt-4 flex-1 text-sm leading-relaxed text-white/65">
          Ringkasan mingguan belum tersedia untuk wilayah ini. Ringkasan dibuat setiap Senin pukul
          06.00 WIB untuk pekan sebelumnya.
        </p>
      )}
    </section>
  );
}

/** Frequent phrases sized by how many reports use them; a click lists those reports. */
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
        <p className="py-6 text-center text-sm text-tinta/55">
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
                  <span className="text-[0.7em] font-normal text-tinta/60 tabular-nums">
                    {k.count}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
