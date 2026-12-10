"use client";

import type { AgencyBrief } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Lightbulb,
  MapPin,
  Printer,
  Repeat,
  Siren,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useStaff } from "@/components/admin/admin-shell";
import { PageHeader } from "@/components/admin/page-header";
import { SummariesSkeleton } from "@/components/skeletons";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { PagerBar } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { nf } from "@/lib/format";
import { useStoredFilters } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { SourceBadge, weekLabel } from "../insights";

/**
 * Weekly briefs per agency (instansi): what to act on, where, with the report codes behind it.
 * Read here and printed by hand; nothing is sent to an agency.
 */
export function AgencyBriefsView() {
  const staff = useStaff();
  const superadmin = staff.role === "superadmin";
  const { get, set } = useStoredFilters("admin.agencyBriefs");
  const agencies = useQuery(orpc.admin.agencies.list.queryOptions());
  const list = agencies.data ?? [];
  const agency = list.find((a) => a.id === get("agency")) ?? list[0];
  const page = Math.max(1, Number(get("page")) || 1);
  const briefs = useQuery({
    ...orpc.admin.agencies.briefs.queryOptions({
      input: { agencyId: agency?.id ?? "", page, pageSize: Number(get("size")) || 6 },
    }),
    enabled: !!agency,
    placeholderData: keepPreviousData,
  });
  const [printing, setPrinting] = useState<string | null>(null);
  // Prints only the chosen week: the others are hidden while the print dialog is open.
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(null);
    window.addEventListener("afterprint", done, { once: true });
    window.print();
    return () => window.removeEventListener("afterprint", done);
  }, [printing]);

  return (
    <>
      <PageHeader
        title="Brief Instansi"
        subtitle={
          <Link href="/admin/analysis" className="inline-flex items-center gap-1 hover:text-ondel">
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Analisis laporan
          </Link>
        }
        actions={
          list.length > 0 && (
            <div className="w-72 max-w-full">
              <Select
                aria-label="Instansi"
                value={agency?.id ?? ""}
                onChange={(e) => set({ agency: e.target.value })}
              >
                {list.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                    {a.isActive ? "" : " (nonaktif)"}
                  </option>
                ))}
              </Select>
            </div>
          )
        }
      />

      {agencies.isError ? (
        <ErrorState error={agencies.error} onRetry={() => agencies.refetch()} />
      ) : !agencies.data ? (
        <SummariesSkeleton />
      ) : !agency ? (
        <Empty
          title="Belum ada instansi"
          text={
            superadmin
              ? "Tambahkan instansi dan kategori laporan yang menjadi urusannya di Pengaturan › Instansi."
              : "Belum ada instansi dengan wilayah kerja di wilayah tugas Anda."
          }
          action={
            superadmin && (
              <Link href="/admin/settings/instansi" className={buttonClass.primary}>
                Atur instansi
              </Link>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07] print:hidden">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-malam text-emas">
                <Building2 className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-extrabold text-malam">{agency.name}</p>
                <p className="text-xs text-tinta/65">
                  {agency.regionName}
                  {agency.duties ? ` · ${agency.duties}` : ""}
                </p>
              </div>
            </div>
          </div>

          {briefs.isError ? (
            <ErrorState error={briefs.error} onRetry={() => briefs.refetch()} />
          ) : !briefs.data ? (
            <SummariesSkeleton />
          ) : !briefs.data.items.length ? (
            <Empty
              title="Belum ada brief"
              text="Brief ditulis otomatis setiap Senin pukul 06.00 WIB untuk pekan sebelumnya, dan beberapa menit setelah instansi disimpan."
            />
          ) : (
            <>
              <ol
                className={cn(
                  "space-y-4 transition-opacity",
                  briefs.isPlaceholderData && "opacity-60",
                )}
              >
                {briefs.data.items.map((b) => (
                  <BriefCard
                    key={b.weekStart}
                    agencyName={agency.name}
                    b={b}
                    hiddenInPrint={!!printing && printing !== b.weekStart}
                    onPrint={() => setPrinting(b.weekStart)}
                  />
                ))}
              </ol>
              <div className="print:hidden">
                <PagerBar
                  page={briefs.data.page}
                  pageSize={briefs.data.pageSize}
                  total={briefs.data.total}
                  onPageChange={(p) => set({ page: String(p) })}
                  onPageSizeChange={(n) => set({ size: String(n) })}
                  sizes={[6, 13, 26]}
                  noun="pekan"
                  loading={briefs.isPlaceholderData}
                />
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}

function Empty({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-2xl bg-white px-6 text-center ring-1 ring-malam/[0.07]">
      <Building2 className="size-9 text-tinta/70" aria-hidden="true" />
      <p className="font-bold text-malam">{title}</p>
      <p className="max-w-md text-sm text-tinta/65">{text}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

const ReportCode = ({ code }: { code: string }) => (
  <Link
    href={`/admin/reports/${code}`}
    className="rounded-md bg-[#eaf1ff] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#1d4fd7] hover:underline"
  >
    {code}
  </Link>
);

function BriefCard({
  agencyName,
  b,
  hiddenInPrint,
  onPrint,
}: {
  agencyName: string;
  b: AgencyBrief;
  hiddenInPrint: boolean;
  onPrint: () => void;
}) {
  const f = b.facts;
  const a = b.brief;
  const change = f?.previousTotal
    ? Math.round(((f.total - f.previousTotal) / f.previousTotal) * 100)
    : null;
  const printed = new Date().toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  });

  return (
    <li
      className={cn(
        "rounded-2xl bg-white p-5 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07] print:break-inside-avoid print:shadow-none print:ring-0",
        hiddenInPrint && "print:hidden",
      )}
    >
      <div className="mb-3 hidden border-b-2 border-malam pb-2 text-sm text-tinta/80 print:block">
        <b className="text-malam">FKDM Provinsi DKI Jakarta</b> · Brief untuk {agencyName}
        <span className="float-right">Dicetak {printed} WIB</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-extrabold text-malam">Pekan {weekLabel(b.weekStart, b.weekEnd)}</h2>
        <SourceBadge provider={b.provider} />
        {f && <span className="text-xs text-tinta/65">{f.scope}</span>}
        <button
          type="button"
          onClick={onPrint}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-bold text-malam ring-1 ring-malam/10 hover:bg-malam/5 print:hidden"
        >
          <Printer className="size-4" aria-hidden="true" /> Cetak / PDF
        </button>
      </div>

      {a && (
        <>
          <p className="mt-2 text-lg leading-snug font-extrabold text-balance text-malam">
            {a.headline}
          </p>
          <p className="mt-1.5 max-w-5xl text-sm leading-relaxed text-tinta/85">{a.situation}</p>
        </>
      )}

      {f && (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          <Num label="laporan" value={nf.format(f.total)} />
          <Num
            label="dari pekan lalu"
            value={
              change === null ? (
                "-"
              ) : (
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5",
                    change > 0 ? "text-ondel" : change < 0 ? "text-[#0e8a5f]" : "",
                  )}
                >
                  {change > 0 ? (
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  ) : change < 0 ? (
                    <ArrowDownRight className="size-4" aria-hidden="true" />
                  ) : null}
                  {Math.abs(change)}%
                </span>
              )
            }
          />
          <Num label="rata-rata 8 pekan" value={String(f.average).replace(".", ",")} />
          <Num label="mendesak" value={nf.format(f.urgent)} alert={f.urgent > 0} />
          <Num label="masih menunggu" value={nf.format(f.waiting)} />
        </div>
      )}

      {a ? (
        <section className="mt-5">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-malam">
            <Lightbulb className="size-4 text-[#b07a00]" aria-hidden="true" /> Saran prioritas
          </h3>
          <ol className="space-y-2.5">
            {a.priorities.map((p, i) => (
              <li
                key={p.title}
                className="flex gap-3 rounded-2xl bg-emas/10 p-4 ring-1 ring-emas/30 print:break-inside-avoid"
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-malam text-xs font-extrabold text-emas">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-malam">{p.title}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-tinta/70">
                    <MapPin className="size-3.5" aria-hidden="true" /> {p.location}
                  </p>
                  <p className="mt-1.5 text-sm text-tinta/85">{p.action}</p>
                  {p.evidence.length > 0 && (
                    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-tinta/65">
                      Bukti:{" "}
                      {p.evidence.map((c) => (
                        <ReportCode key={c} code={c} />
                      ))}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        f &&
        f.total > 0 && (
          <p className="mt-4 rounded-xl bg-malam/[0.04] px-4 py-2.5 text-sm text-tinta/75">
            Saran prioritas ditulis AI bila Analisis AI aktif. Angka dan temuan di bawah tetap
            dihitung sistem.
          </p>
        )
      )}

      {f && (
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {f.hotspots.length > 0 && (
            <Section icon={Repeat} title="Titik rawan berulang">
              {f.hotspots.map((h) => (
                <li key={`${h.lat},${h.lng}`} className="space-y-1">
                  <p className="font-semibold text-malam">{h.place}</p>
                  <p className="text-xs text-tinta/70">
                    {h.count} laporan dalam {h.weeks} dari 4 pekan terakhir
                    {h.field ? ` · ${h.field}` : ""} · terakhir {h.lastAt}
                  </p>
                  <p className="flex flex-wrap gap-1.5">
                    {h.codes.map((c) => (
                      <ReportCode key={c} code={c} />
                    ))}
                  </p>
                </li>
              ))}
            </Section>
          )}
          {f.spikes.length > 0 && (
            <Section icon={TrendingUp} title="Naik dibanding biasanya">
              {f.spikes.map((s) => (
                <li key={`${s.district}-${s.field}`}>
                  <p className="font-semibold text-malam">
                    {s.field} di Kec. {s.district}
                  </p>
                  <p className="text-xs text-tinta/70">
                    {s.recent} laporan sepekan, biasanya {String(s.usual).replace(".", ",")} ·{" "}
                    {s.level === "lonjakan" ? "Lonjakan" : "Naik"}
                  </p>
                </li>
              ))}
            </Section>
          )}
          {f.urgentReports.length > 0 && (
            <Section icon={Siren} title="Laporan mendesak">
              {f.urgentReports.map((r) => (
                <li key={r.code} className="flex items-start gap-2">
                  <ReportCode code={r.code} />
                  <span className="min-w-0">
                    <span className="block text-malam">{r.title}</span>
                    <span className="text-xs text-tinta/65">
                      {r.place} · {r.createdAt} ·{" "}
                      {r.status === "submitted" ? "Menunggu" : "Diterima"}
                    </span>
                  </span>
                </li>
              ))}
            </Section>
          )}
          {(f.topCategories.length > 0 || f.topPlaces.length > 0) && (
            <Section icon={MapPin} title="Kategori dan wilayah terbanyak">
              {f.topCategories.length > 0 && (
                <li className="text-tinta/85">
                  {f.topCategories.map((c) => `${c.name} (${c.count})`).join(", ")}
                </li>
              )}
              {f.topPlaces.length > 0 && (
                <li className="text-tinta/85">
                  {f.topPlaces.map((c) => `${c.name} (${c.count})`).join(", ")}
                </li>
              )}
            </Section>
          )}
        </div>
      )}
      {f && f.total === 0 && (
        <p className="mt-4 text-sm text-tinta/70">
          Tidak ada laporan untuk kategori {f.categories.join(", ")} di {f.scope} pekan ini.
        </p>
      )}
    </li>
  );
}

function Num({
  label,
  value,
  alert = false,
}: {
  label: string;
  value: React.ReactNode;
  alert?: boolean;
}) {
  return (
    <div className="rounded-xl bg-krem/50 p-3 ring-1 ring-malam/[0.05]">
      <p className={cn("text-xl font-extrabold tabular-nums text-malam", alert && "text-ondel")}>
        {value}
      </p>
      <p className="text-xs text-tinta/65">{label}</p>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof MapPin;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl p-4 ring-1 ring-malam/[0.08] print:break-inside-avoid">
      <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-extrabold text-malam">
        <Icon className="size-4 text-[#b07a00]" aria-hidden="true" /> {title}
      </h3>
      <ul className="space-y-3 text-sm">{children}</ul>
    </section>
  );
}
