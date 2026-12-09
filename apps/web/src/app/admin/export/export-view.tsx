"use client";

import type { Analysis, ReportsListInput } from "@fkdm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  Eye,
  Lock,
  RefreshCw,
  TableProperties,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useStaff } from "@/components/admin/admin-shell";
import { EXPORT_HANDOVER } from "@/components/admin/export-link";
import { useGlobalFilters } from "@/components/admin/global-filters";
import { PageHeader } from "@/components/admin/page-header";
import { useRegionLabel } from "@/components/admin/region-selects";
import { STATUS_FILTERS } from "@/components/report/status-badge";
import { buttonClass } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { orpc } from "@/lib/api";
import { downloadFromApi, postJson } from "@/lib/download";
import { nf, ROLE_LABEL } from "@/lib/format";
import { PERIODS } from "@/lib/periods";
import { readStored, takeOnce, useStoredFilters, writeStored } from "@/lib/stored-state";
import { cn } from "@/lib/utils";
import { ColumnsStep, PersonalNote } from "./columns-step";
import {
  ANALYSIS_SECTIONS,
  type Column,
  DATASET_LIST,
  DATASETS,
  type Dataset,
  defaultColumns,
  type Format,
  formatInfo,
  STEPS,
} from "./export-config";
import { FilterStep, type Store } from "./filter-step";

/** The choices kept between visits (filters live with their list pages). */
type Draft = {
  dataset: Dataset | null;
  format: Record<Dataset, Format>;
  columns: Record<Dataset, string[]>;
  order: Record<Dataset, string>;
  photos: boolean;
  auditRange: { from: string; to: string };
};

const DRAFT_KEY = "admin.export";
const initialDraft = (): Draft => ({
  dataset: null,
  format: { reports: "xlsx", users: "xlsx", audit: "xlsx", analysis: "pdf" },
  columns: {
    reports: defaultColumns("reports"),
    users: defaultColumns("users"),
    audit: defaultColumns("audit"),
    analysis: [],
  },
  order: { reports: "occurredAsc", users: "name", audit: "newest", analysis: "" },
  photos: true,
  auditRange: { from: "", to: "" },
});

type Preview = {
  columns: { key: string; label: string }[];
  rows: string[][];
  alerts: string[][];
  total: number;
  limit: number;
};

export function ExportView() {
  const me = useStaff();
  const superadmin = me.role === "superadmin";
  const allowed = (d: Dataset) => superadmin || !DATASETS[d].superadminOnly;

  const [draft, setDraft] = useState<Draft>(() => {
    const saved = readStored<Partial<Draft>>(DRAFT_KEY, {});
    const base = initialDraft();
    return {
      ...base,
      ...saved,
      format: { ...base.format, ...saved.format },
      columns: { ...base.columns, ...saved.columns },
      order: { ...base.order, ...saved.order },
    };
  });
  useEffect(() => writeStored(DRAFT_KEY, draft), [draft]);
  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));
  const dataset = draft.dataset && allowed(draft.dataset) ? draft.dataset : null;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** File name of the finished download. */
  const [done, setDone] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [direction, setDirection] = useState(1);
  const go = (next: number) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    setReached((r) => Math.max(r, next));
    setDone(null);
  };

  // Opened from a list page's "Ekspor": that dataset, straight to its filters.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, on arrival
  useEffect(() => {
    const handed = takeOnce(EXPORT_HANDOVER) as Dataset | null;
    if (handed && DATASET_LIST.includes(handed) && allowed(handed)) {
      patch({ dataset: handed });
      setStep(1);
      setReached(1);
    }
  }, []);

  const stores: Record<Dataset, Store> = {
    reports: useStoredFilters("admin.reports"),
    analysis: useStoredFilters("admin.analysis"),
    users: useStoredFilters("admin.users"),
    audit: useStoredFilters("admin.audit"),
  };
  const global = useGlobalFilters();
  const region = useRegionLabel(global.region).label;
  const periodLabel =
    global.from || global.to
      ? `${global.from || "awal"} s.d. ${global.to || "hari ini"}`
      : global.days
        ? `${PERIODS.find((p) => p.days === global.days)?.label ?? `${global.days} hari`} terakhir`
        : "Semua waktu";

  const format = dataset ? draft.format[dataset] : "xlsx";
  const columns = dataset ? draft.columns[dataset] : [];
  const order = dataset ? draft.order[dataset] : "";
  const body = dataset ? requestBody(dataset, draft, stores[dataset].get, global.query) : null;

  const isAnalysis = dataset === "analysis";
  const preview = useQuery({
    queryKey: ["export-preview", dataset, body],
    queryFn: () => postJson<Preview>(`/exports/${dataset}/preview`, body),
    enabled: !!dataset && !isAnalysis && step >= 1 && (format === "pdf" || columns.length > 0),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
  // The analysis briefing previews the same numbers the page shows.
  const analysis = useQuery({
    ...orpc.admin.analysis.queryOptions({
      input: (isAnalysis ? body : {}) as Parameters<
        typeof orpc.admin.analysis.queryOptions
      >[0]["input"],
    }),
    enabled: isAnalysis && step >= 1,
    placeholderData: keepPreviousData,
  });
  const current = isAnalysis ? analysis : preview;
  const total = (isAnalysis ? analysis.data?.total : preview.data?.total) ?? null;

  const meta = dataset ? DATASETS[dataset] : null;
  const personal = meta
    ? columns
        .map((k) => meta.columns.find((c) => c.key === k))
        .filter((c): c is Column => !!c?.personal)
    : [];
  const [agreed, setAgreed] = useState(false);
  const needsAgreement = format !== "pdf" && personal.length > 0;

  async function download() {
    if (!dataset) return;
    setBusy(true);
    setError(null);
    try {
      setDone(await downloadFromApi(`/exports/${dataset}`, { body }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const canNext =
    step === 0 ? !!dataset : step === 2 ? format === "pdf" || columns.length > 0 : step < 3;
  const filters = dataset
    ? filterSummary(dataset, stores[dataset].get, draft.auditRange, region, periodLabel)
    : [];

  return (
    <>
      <PageHeader
        title="Ekspor data"
        subtitle="Unduh laporan, analisis, pengguna, atau log audit dalam empat langkah"
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          <Stepper
            step={step}
            reached={dataset ? reached : 0}
            onStep={go}
            captions={[
              meta?.title,
              total === null || !meta ? undefined : `${nf.format(total)} ${meta.noun}`,
              meta && dataset
                ? `${formatInfo(dataset, format).label}${format === "pdf" ? "" : ` · ${columns.length} kolom`}`
                : undefined,
              done ? "Selesai" : undefined,
            ]}
          />

          <section className="overflow-hidden rounded-3xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
            <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-malam/[0.08] bg-[#eef1f7] px-6 py-4">
              <span className="text-xs font-bold tracking-wide text-tinta/65 uppercase">
                Langkah {step + 1} dari {STEPS.length}
              </span>
              <h2 className="text-lg font-extrabold text-malam">{STEPS[step]?.title}</h2>
            </header>

            <div className="relative p-6">
              <AnimatePresence mode="wait" initial={false} custom={direction}>
                <motion.div
                  key={step}
                  custom={direction}
                  initial={{ opacity: 0, x: direction * 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -24 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  {step === 0 && (
                    <DatasetStep
                      value={dataset}
                      allowed={allowed}
                      onChange={(d) => {
                        if (d !== dataset) setReached(0);
                        setAgreed(false);
                        patch({ dataset: d });
                      }}
                    />
                  )}
                  {step === 1 && dataset && (
                    <FilterStep
                      dataset={dataset}
                      stores={stores}
                      auditRange={draft.auditRange}
                      onAuditRange={(auditRange) => patch({ auditRange })}
                      periodLabel={periodLabel}
                    />
                  )}
                  {step === 2 && dataset && (
                    <ColumnsStep
                      dataset={dataset}
                      format={format}
                      onFormat={(f) => patch({ format: { ...draft.format, [dataset]: f } })}
                      columns={columns}
                      onColumns={(c) => {
                        setAgreed(false);
                        patch({ columns: { ...draft.columns, [dataset]: c } });
                      }}
                      order={order}
                      onOrder={(o) => patch({ order: { ...draft.order, [dataset]: o } })}
                      photos={draft.photos}
                      onPhotos={(photos) => patch({ photos })}
                    />
                  )}
                  {step === 3 && isAnalysis && (
                    <AnalysisPreview
                      data={analysis.data}
                      error={analysis.error}
                      onRetry={() => analysis.refetch()}
                      done={done}
                      onAgain={download}
                      onRestart={() => {
                        setDone(null);
                        go(0);
                      }}
                    />
                  )}
                  {step === 3 && dataset && meta && !isAnalysis && (
                    <PreviewStep
                      noun={meta.noun}
                      format={format}
                      preview={preview.data}
                      loading={preview.isPending}
                      refreshing={preview.isFetching}
                      error={preview.error}
                      onRetry={() => preview.refetch()}
                      personal={personal}
                      needsAgreement={needsAgreement}
                      agreed={agreed}
                      onAgreed={setAgreed}
                      done={done}
                      onAgain={download}
                      onRestart={() => {
                        setDone(null);
                        go(0);
                      }}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            <footer className="flex flex-wrap items-center gap-3 border-t border-malam/[0.08] px-6 py-4">
              {step > 0 && (
                <button
                  type="button"
                  className={buttonClass.secondary}
                  onClick={() => go(step - 1)}
                >
                  <ArrowLeft className="size-4" aria-hidden="true" /> Kembali
                </button>
              )}
              {error && (
                <p role="alert" className="text-sm font-semibold text-ondel">
                  {error}
                </p>
              )}
              <div className="ml-auto">
                {step < 3 ? (
                  <button
                    type="button"
                    className={buttonClass.primary}
                    disabled={!canNext}
                    onClick={() => go(step + 1)}
                  >
                    {step === 2 ? "Lihat pratinjau" : "Lanjut"}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                ) : (
                  !done && (
                    <button
                      type="button"
                      className={cn(buttonClass.primary, "px-6")}
                      disabled={busy || !total || (needsAgreement && !agreed)}
                      onClick={download}
                    >
                      {busy ? (
                        <Spinner className="size-4" />
                      ) : (
                        <Download className="size-4" aria-hidden="true" />
                      )}
                      {busy
                        ? isAnalysis
                          ? "Menyusun PDF…"
                          : "Menyiapkan berkas…"
                        : `Unduh ${dataset ? formatInfo(dataset, format).label : ""}`}
                    </button>
                  )
                )}
              </div>
            </footer>
          </section>
        </div>

        <Summary
          dataset={dataset}
          total={total}
          limit={isAnalysis ? null : (preview.data?.limit ?? null)}
          loading={!!dataset && step >= 1 && current.isFetching && total === null}
          format={format}
          columns={columns.length}
          order={meta && order ? meta.orders[order] : undefined}
          filters={filters}
          personal={personal.length > 0 && format !== "pdf"}
        />
      </div>
    </>
  );
}

/** The API body for the current choices. */
function requestBody(
  dataset: Dataset,
  draft: Draft,
  get: (k: string) => string,
  query: { regionCode?: string; days: number | null; from?: string; to?: string },
) {
  const format = draft.format[dataset];
  const columns = draft.columns[dataset];
  const order = draft.order[dataset];
  if (dataset === "analysis")
    return {
      ...query,
      categoryId: get("category") || undefined,
      status: get("status") || undefined,
      urgency: get("urgency") === "high" ? "high" : undefined,
    };
  if (dataset === "users")
    return {
      format,
      columns,
      order,
      filters: {
        q: get("q") || undefined,
        role: get("role") || undefined,
        status: get("status") || undefined,
        regionCode: get("city") || undefined,
      },
    };
  if (dataset === "audit")
    return {
      format,
      columns,
      order,
      filters: {
        q: get("q") || undefined,
        group: get("group") || undefined,
        from: draft.auditRange.from || undefined,
        to: draft.auditRange.to || undefined,
      },
    };
  const filters: Omit<ReportsListInput, "page" | "pageSize"> = {
    q: get("q") || undefined,
    status: (get("status") || undefined) as ReportsListInput["status"],
    urgency: get("urgency") === "high" ? "high" : undefined,
    categoryId: get("category") || undefined,
    ...query,
    dateField: get("date") === "occurred" ? "occurred" : "created",
    waitingDays: Number(get("wait")) || undefined,
    reviewer: get("reviewer") || undefined,
    reporterId: get("reporter") || undefined,
    attachments: (["with", "without"].includes(get("att")) ? get("att") : undefined) as
      | "with"
      | "without"
      | undefined,
  };
  return {
    format,
    // The PDF has a fixed layout; columns only shape the preview.
    columns: format === "pdf" ? defaultColumns("reports") : columns,
    order,
    photos: draft.photos,
    filters,
  };
}

/** The active filters in words, for the summary panel. */
function filterSummary(
  dataset: Dataset,
  get: (k: string) => string,
  range: { from: string; to: string },
  region: string,
  period: string,
) {
  const out: string[] = [];
  const q = get("q") && `Kata kunci “${get("q")}”`;
  if (dataset === "analysis") {
    out.push(region, period);
    if (get("category")) out.push("Satu bidang/kategori");
    const status = STATUS_FILTERS.find((s) => s.value && s.value === get("status"));
    if (status) out.push(status.label);
    if (get("urgency") === "high") out.push("Hanya mendesak");
  } else if (dataset === "reports") {
    out.push(region, period);
    const status = STATUS_FILTERS.find((s) => s.value && s.value === get("status"));
    if (status) out.push(status.label);
    if (get("urgency") === "high") out.push("Hanya mendesak");
    if (get("category")) out.push("Satu kategori");
    if (get("date") === "occurred") out.push("Menurut tanggal kejadian");
    if (get("att")) out.push(get("att") === "with" ? "Ada lampiran" : "Tanpa lampiran");
    if (get("wait")) out.push(`Menunggu > ${get("wait")} hari`);
    if (get("reviewer")) out.push("Peninjau tertentu");
    if (get("reporter")) out.push(`Pelapor: ${get("reporterName") || "terpilih"}`);
  } else if (dataset === "users") {
    if (get("role")) out.push(ROLE_LABEL[get("role")] ?? get("role"));
    if (get("status")) out.push(get("status") === "active" ? "Akun aktif" : "Akun nonaktif");
    if (get("city")) out.push("Satu wilayah");
  } else {
    if (get("group")) out.push("Satu jenis aksi");
    if (range.from || range.to) out.push(`${range.from || "awal"} s.d. ${range.to || "hari ini"}`);
  }
  if (q) out.push(q);
  return out;
}

// ---------------- Stepper ----------------

function Stepper({
  step,
  reached,
  onStep,
  captions,
}: {
  step: number;
  reached: number;
  onStep: (step: number) => void;
  captions: (string | undefined)[];
}) {
  return (
    <nav aria-label="Langkah ekspor">
      <ol className="flex items-start rounded-3xl bg-white p-3 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07] sm:p-4">
        {STEPS.map((s, i) => {
          const current = i === step;
          const complete = i < step || (i < reached && i !== step);
          const open = i <= reached;
          return (
            <li key={s.title} className="relative flex flex-1 flex-col items-center text-center">
              {/* The line to the next step fills as the steps are done. */}
              {i < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute top-[18px] left-[calc(50%+24px)] h-0.5 w-[calc(100%-48px)] overflow-hidden rounded-full bg-malam/10"
                >
                  <span
                    className="block h-full bg-gradient-to-r from-kelapa to-emas transition-[width] duration-500 ease-out"
                    style={{ width: i < step ? "100%" : "0%" }}
                  />
                </span>
              )}
              <button
                type="button"
                disabled={!open}
                onClick={() => onStep(i)}
                aria-current={current ? "step" : undefined}
                className="group flex flex-col items-center gap-2 rounded-2xl px-1 disabled:cursor-not-allowed"
              >
                <span
                  className={cn(
                    "grid size-9 place-items-center rounded-full text-sm font-extrabold transition-all duration-300",
                    current
                      ? "bg-malam text-white shadow-[0_6px_16px_-6px_rgba(11,23,54,0.6)] ring-4 ring-emas/35"
                      : complete
                        ? "bg-kelapa text-white"
                        : "bg-malam/[0.06] text-malam/50 group-enabled:group-hover:bg-malam/10",
                  )}
                >
                  {complete ? <Check className="size-4" aria-hidden="true" /> : i + 1}
                </span>
                <span className="leading-tight">
                  <span
                    className={cn(
                      "block text-sm font-bold",
                      current ? "text-malam" : open ? "text-malam/80" : "text-tinta/50",
                    )}
                  >
                    {s.title}
                  </span>
                  <span className="mt-0.5 hidden text-xs text-tinta/60 sm:block">
                    {captions[i] ?? s.hint}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// ---------------- Step 1 ----------------

function DatasetStep({
  value,
  allowed,
  onChange,
}: {
  value: Dataset | null;
  allowed: (d: Dataset) => boolean;
  onChange: (d: Dataset) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-4 text-sm text-tinta/75">Pilih data yang ingin diunduh.</legend>
      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {DATASET_LIST.map((d) => {
          const m = DATASETS[d];
          const on = value === d;
          const ok = allowed(d);
          return (
            <label
              key={d}
              className={cn(
                "relative flex flex-col gap-4 rounded-2xl p-5 ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emas",
                !ok
                  ? "cursor-not-allowed bg-malam/[0.02] opacity-60 ring-malam/10"
                  : on
                    ? "cursor-pointer bg-white shadow-[0_10px_30px_-18px_rgba(11,23,54,0.55)] ring-2 ring-malam"
                    : "cursor-pointer bg-white ring-malam/12 hover:-translate-y-0.5 hover:ring-malam/30",
              )}
            >
              <input
                type="radio"
                name="dataset"
                value={d}
                checked={on}
                disabled={!ok}
                onChange={() => onChange(d)}
                className="sr-only"
              />
              <span className="flex items-start justify-between">
                <span className={cn("grid size-12 place-items-center rounded-2xl", m.tone)}>
                  <m.icon className="size-6" aria-hidden="true" />
                </span>
                {on ? (
                  <span className="grid size-6 place-items-center rounded-full bg-malam text-white">
                    <Check className="size-3.5" aria-hidden="true" />
                  </span>
                ) : !ok ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-malam/[0.06] px-2 py-0.5 text-xs font-bold text-tinta/70">
                    <Lock className="size-3" aria-hidden="true" /> Superadmin
                  </span>
                ) : null}
              </span>
              <span>
                <span className="block text-lg font-extrabold text-malam">{m.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-tinta/75">
                  {m.description}
                </span>
              </span>
              <span className="mt-auto flex flex-wrap gap-1.5 border-t border-malam/[0.07] pt-3">
                {m.formats.map((f) => (
                  <span
                    key={f}
                    className="rounded-full bg-krem px-2 py-0.5 text-xs font-bold text-malam/75"
                  >
                    {f.toUpperCase() === "XLSX" ? "Excel" : f.toUpperCase()}
                  </span>
                ))}
                <span className="rounded-full bg-krem px-2 py-0.5 text-xs font-bold text-malam/75">
                  {d === "analysis"
                    ? `${ANALYSIS_SECTIONS.length} bagian`
                    : `${m.columns.length} kolom`}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

// ---------------- Step 4 ----------------

function PreviewStep({
  noun,
  format,
  preview,
  loading,
  refreshing,
  error,
  onRetry,
  personal,
  needsAgreement,
  agreed,
  onAgreed,
  done,
  onAgain,
  onRestart,
}: {
  noun: string;
  format: Format;
  preview: Preview | undefined;
  loading: boolean;
  refreshing: boolean;
  error: Error | null;
  onRetry: () => void;
  personal: Column[];
  needsAgreement: boolean;
  agreed: boolean;
  onAgreed: (v: boolean) => void;
  done: string | null;
  onAgain: () => void;
  onRestart: () => void;
}) {
  if (done)
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <motion.span
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
          className="grid size-16 place-items-center rounded-full bg-kelapa/12 text-kelapa"
        >
          <CheckCircle2 className="size-9" aria-hidden="true" />
        </motion.span>
        <p className="text-xl font-extrabold text-malam">Berkas berhasil diunduh</p>
        <p className="max-w-md text-sm text-tinta/70">
          <b className="text-malam">{done}</b> tersimpan di folder unduhan. Ekspor ini tercatat di
          log audit.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <button type="button" className={buttonClass.secondary} onClick={onAgain}>
            <Download className="size-4" aria-hidden="true" /> Unduh lagi
          </button>
          <button type="button" className={buttonClass.primary} onClick={onRestart}>
            <RefreshCw className="size-4" aria-hidden="true" /> Ekspor data lain
          </button>
        </div>
      </div>
    );

  if (error)
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="font-bold text-malam">Pratinjau gagal dimuat</p>
        <p className="text-sm text-tinta/70">{error.message}</p>
        <button type="button" className={buttonClass.secondary} onClick={onRetry}>
          <RefreshCw className="size-4" aria-hidden="true" /> Coba lagi
        </button>
      </div>
    );

  const total = preview?.total ?? 0;
  const limit = preview?.limit ?? 0;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-bold text-malam">
            <Eye className="size-4 text-[#1f6fd1]" aria-hidden="true" /> Pratinjau isi berkas
            {refreshing && <Spinner className="size-3.5 text-tinta/50" />}
          </p>
          <p className="mt-0.5 text-sm text-tinta/70">
            {loading ? (
              "Memuat contoh baris…"
            ) : (
              <>
                {preview?.rows.length ?? 0} baris pertama dari{" "}
                <b className="text-malam">
                  {nf.format(total)} {noun}
                </b>{" "}
                yang akan diekspor
                {format === "pdf" && ". PDF menampilkan tiap laporan sebagai halaman tersendiri"}
              </>
            )}
          </p>
        </div>
        {!loading && total > limit && (
          <span className="rounded-full bg-emas/15 px-3 py-1 text-xs font-bold text-[#8a5a00] dark:text-emas">
            Dibatasi {nf.format(limit)} baris pertama. Persempit filter untuk sisanya.
          </span>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholder rows
            <Skeleton key={i} className="h-9 w-full rounded-lg" />
          ))}
        </div>
      ) : total === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-krem/50 py-12 text-center">
          <TableProperties className="size-8 text-tinta/50" aria-hidden="true" />
          <p className="font-bold text-malam">Tidak ada data yang cocok</p>
          <p className="text-sm text-tinta/70">Longgarkan filter di langkah 2 lalu coba lagi.</p>
        </div>
      ) : (
        <div className="scroll-quiet max-h-[26rem] overflow-auto rounded-2xl ring-1 ring-malam/[0.08]">
          <table className="w-full min-w-max border-separate border-spacing-0 text-left text-sm">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="bg-malam px-3 py-2.5 text-xs font-bold text-white/60">#</th>
                {preview?.columns.map((c) => (
                  <th
                    key={c.key}
                    className="bg-malam px-3 py-2.5 text-xs font-bold whitespace-nowrap text-white"
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {preview?.rows.map((row, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: rows have no id of their own
                <tr key={i} className="bg-white even:bg-krem/40">
                  <td className="border-b border-malam/[0.06] px-3 py-2 text-xs text-tinta/50 tabular-nums">
                    {i + 1}
                  </td>
                  {row.map((cell, j) => {
                    const key = preview.columns[j]?.key ?? String(j);
                    return (
                      <td
                        key={key}
                        title={cell.length > 60 ? cell : undefined}
                        className={cn(
                          "max-w-72 truncate border-b border-malam/[0.06] px-3 py-2 text-tinta/85",
                          preview.alerts[i]?.includes(key) && "font-bold text-ondel",
                        )}
                      >
                        {cell || <span className="text-tinta/35">kosong</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {personal.length > 0 && format !== "pdf" && <PersonalNote columns={personal} />}
      {needsAgreement && (
        <label className="flex cursor-pointer items-start gap-3 text-sm text-tinta/85">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => onAgreed(e.target.checked)}
            className="mt-0.5 size-4 accent-malam"
          />
          Saya memahami berkas ini memuat data pribadi dan akan menjaganya.
        </label>
      )}
    </div>
  );
}

// ---------------- Summary ----------------

function Summary({
  dataset,
  total,
  limit,
  loading,
  format,
  columns,
  order,
  filters,
  personal,
}: {
  dataset: Dataset | null;
  total: number | null;
  limit: number | null;
  loading: boolean;
  format: Format;
  columns: number;
  order?: string;
  filters: string[];
  personal: boolean;
}) {
  const meta = dataset ? DATASETS[dataset] : null;
  return (
    <aside className="overflow-hidden rounded-3xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07] xl:sticky xl:top-0">
      <div className="relative overflow-hidden bg-malam px-5 py-5 text-white">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-10 size-32 rounded-full bg-emas/20 blur-2xl"
        />
        <p className="text-xs font-bold tracking-wide text-white/60 uppercase">Ringkasan ekspor</p>
        {meta ? (
          <>
            <p className="mt-2 flex items-center gap-2 text-lg font-extrabold">
              <meta.icon className="size-5 text-emas" aria-hidden="true" /> {meta.title}
            </p>
            <p className="mt-3 text-3xl font-extrabold tabular-nums">
              {loading || total === null ? (
                <span className="text-white/40">…</span>
              ) : (
                nf.format(limit !== null ? Math.min(total, limit) : total)
              )}
              <span className="ml-1.5 text-sm font-semibold text-white/60">
                {dataset === "analysis" ? "laporan dianalisis" : "baris"}
              </span>
            </p>
            {total !== null && limit !== null && total > limit && (
              <p className="mt-1 text-xs text-emas">
                dari {nf.format(total)} {meta.noun} yang cocok
              </p>
            )}
          </>
        ) : (
          <p className="mt-2 text-sm text-white/70">Pilih data di langkah 1.</p>
        )}
      </div>
      {meta && (
        <dl className="divide-y divide-malam/[0.06] px-5 text-sm">
          <Row label="Format">{dataset ? formatInfo(dataset, format).label : ""}</Row>
          <Row label="Kolom">{format === "pdf" ? "Tata letak tetap" : `${columns} kolom`}</Row>
          {order && <Row label="Urutan">{order}</Row>}
          <div className="py-3">
            <dt className="text-xs font-bold tracking-wide text-tinta/60 uppercase">Filter</dt>
            <dd className="mt-2 flex flex-wrap gap-1.5">
              {filters.length ? (
                filters.map((f) => (
                  <span
                    key={f}
                    className="rounded-full bg-krem px-2.5 py-1 text-xs font-semibold text-malam/80"
                  >
                    {f}
                  </span>
                ))
              ) : (
                <span className="text-tinta/60">Tanpa filter, semua data</span>
              )}
            </dd>
          </div>
          {personal && (
            <div className="py-3 text-xs font-semibold text-ondel">Memuat data pribadi</div>
          )}
        </dl>
      )}
    </aside>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-3">
      <dt className="text-xs font-bold tracking-wide text-tinta/60 uppercase">{label}</dt>
      <dd className="text-right font-semibold text-malam">{children}</dd>
    </div>
  );
}

// ---------------- Analysis preview ----------------

/** A miniature of the briefing: the cover's numbers and the contents it will hold. */
function AnalysisPreview({
  data,
  error,
  onRetry,
  done,
  onAgain,
  onRestart,
}: {
  data: Analysis | undefined;
  error: Error | null;
  onRetry: () => void;
  done: string | null;
  onAgain: () => void;
  onRestart: () => void;
}) {
  if (done || error)
    return (
      <PreviewStep
        noun="laporan"
        format="pdf"
        preview={undefined}
        loading={false}
        refreshing={false}
        error={error}
        onRetry={onRetry}
        personal={[]}
        needsAgreement={false}
        agreed
        onAgreed={() => {}}
        done={done}
        onAgain={onAgain}
        onRestart={onRestart}
      />
    );
  if (!data)
    return (
      <div className="grid gap-5 md:grid-cols-[14rem_1fr]">
        <Skeleton className="aspect-[1/1.41] rounded-2xl" />
        <div className="space-y-2">
          {ANALYSIS_SECTIONS.map(([t]) => (
            <Skeleton key={t} className="h-9 rounded-lg" />
          ))}
        </div>
      </div>
    );
  return (
    <div className="grid items-start gap-6 md:grid-cols-[14rem_1fr]">
      {/* The cover in miniature */}
      <motion.div
        initial={{ opacity: 0, rotate: -3, y: 10 }}
        animate={{ opacity: 1, rotate: -1.5, y: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 18 }}
        className="relative flex aspect-[1/1.41] flex-col overflow-hidden rounded-2xl bg-[#0b1736] p-4 text-white shadow-[0_24px_50px_-24px_rgba(11,23,54,0.8)]"
      >
        <span
          aria-hidden="true"
          className="absolute -top-10 -right-10 size-36 rounded-full bg-[radial-gradient(circle,rgba(245,184,46,0.4),transparent_65%)]"
        />
        <p className="text-[10px] font-bold">
          FKDM <span className="text-emas">Jakarta</span>
        </p>
        <p className="mt-auto w-fit rounded-full bg-emas/15 px-2 py-0.5 text-[8px] font-bold tracking-wider text-emas uppercase">
          Laporan analisis
        </p>
        <p className="mt-1.5 text-base leading-tight font-extrabold">
          Analisis Laporan Kewaspadaan Dini
        </p>
        <p className="mt-1 text-xs font-bold text-emas">
          {data.scope.name.replace("Kota Administrasi ", "")}
        </p>
        <div className="mt-3 mb-2 grid grid-cols-3 gap-1.5">
          {[
            [data.total, "laporan"],
            [data.urgency.high, "mendesak"],
            [data.kpis.reporters, "pelapor"],
          ].map(([v, l]) => (
            <span key={l} className="rounded-md bg-white/[0.06] px-1.5 py-1 ring-1 ring-white/10">
              <b className="block text-sm">{nf.format(Number(v))}</b>
              <span className="text-[8px] text-white/65">{l}</span>
            </span>
          ))}
        </div>
      </motion.div>

      <div>
        <p className="flex items-center gap-2 text-sm font-bold text-malam">
          <Eye className="size-4 text-[#1f6fd1]" aria-hidden="true" /> Isi dokumen
        </p>
        <p className="mt-0.5 mb-3 text-sm text-tinta/70">
          {nf.format(data.total)} laporan di {data.scope.name} · sampul, daftar isi, dan{" "}
          {ANALYSIS_SECTIONS.length} bagian (±{ANALYSIS_SECTIONS.length + 2} halaman A4)
        </p>
        <ol className="space-y-1.5">
          {ANALYSIS_SECTIONS.map(([title, hint], i) => (
            <motion.li
              key={title}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.05 * i }}
              className="flex items-center gap-3 rounded-xl bg-krem/50 px-3 py-2"
            >
              <span className="w-6 text-sm font-extrabold text-[#b07a00] tabular-nums">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm">
                <b className="text-malam">{title}</b>
                <span className="text-tinta/60"> · {hint}</span>
              </span>
              <span className="text-xs font-bold text-tinta/50 tabular-nums">hal. {i + 3}</span>
            </motion.li>
          ))}
        </ol>
        {data.total === 0 && (
          <p className="mt-3 text-sm font-semibold text-ondel">
            Tidak ada laporan pada filter ini. Longgarkan filter di langkah 2.
          </p>
        )}
      </div>
    </div>
  );
}
