"use client";

import { PDF_EXPORT_LIMIT } from "@fkdm/shared";
import { ArrowDown, ArrowUp, Check, ImageIcon, ShieldAlert, X } from "lucide-react";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  ANALYSIS_SECTIONS,
  type Column,
  DATASETS,
  type Dataset,
  defaultColumns,
  type Format,
  formatInfo,
} from "./export-config";

/** Step 3: file format, which columns in which order, and the row order. */
export function ColumnsStep({
  dataset,
  format,
  onFormat,
  columns,
  onColumns,
  order,
  onOrder,
  photos,
  onPhotos,
}: {
  dataset: Dataset;
  format: Format;
  onFormat: (format: Format) => void;
  columns: string[];
  onColumns: (columns: string[]) => void;
  order: string;
  onOrder: (order: string) => void;
  photos: boolean;
  onPhotos: (photos: boolean) => void;
}) {
  const meta = DATASETS[dataset];
  const all = meta.columns;
  const byKey = new Map(all.map((c) => [c.key, c]));
  const groups = [...new Set(all.map((c) => c.group))];
  const toggle = (key: string) =>
    onColumns(columns.includes(key) ? columns.filter((k) => k !== key) : [...columns, key]);
  const move = (i: number, by: -1 | 1) => {
    const next = [...columns];
    const [item] = next.splice(i, 1);
    if (item) next.splice(i + by, 0, item);
    onColumns(next);
  };
  const personal = columns.map((k) => byKey.get(k)).filter((c): c is Column => !!c?.personal);

  return (
    <div className="space-y-7">
      <fieldset>
        <legend className="mb-2.5 text-xs font-bold tracking-wide text-tinta/70 uppercase">
          Format berkas
        </legend>
        <div
          className={cn(
            "grid gap-3",
            meta.formats.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2",
          )}
        >
          {meta.formats.map((f) => {
            const info = formatInfo(dataset, f);
            const on = format === f;
            return (
              <label
                key={f}
                className={cn(
                  "relative flex cursor-pointer gap-3 rounded-2xl p-4 ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emas",
                  on
                    ? "bg-malam text-white ring-malam"
                    : "bg-white ring-malam/12 hover:ring-malam/30",
                )}
              >
                <input
                  type="radio"
                  name="format"
                  value={f}
                  checked={on}
                  onChange={() => onFormat(f)}
                  className="sr-only"
                />
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl",
                    on ? "bg-white/10 text-emas" : "bg-malam/[0.06] text-malam/70",
                  )}
                >
                  <info.icon className="size-5" aria-hidden="true" />
                </span>
                <span className="leading-tight">
                  <span className="block font-bold">{info.label}</span>
                  <span
                    className={cn("mt-1 block text-xs", on ? "text-white/70" : "text-tinta/65")}
                  >
                    {info.hint}
                  </span>
                </span>
                {on && (
                  <Check className="absolute top-3 right-3 size-4 text-emas" aria-hidden="true" />
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      {dataset === "analysis" ? (
        <div>
          <p className="mb-2.5 text-xs font-bold tracking-wide text-tinta/70 uppercase">
            Isi dokumen
          </p>
          <ol className="grid gap-2 sm:grid-cols-2">
            {ANALYSIS_SECTIONS.map(([title, hint], i) => (
              <li
                key={title}
                className="flex items-start gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-malam/10"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-malam text-xs font-extrabold text-emas">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="leading-tight">
                  <b className="block text-sm text-malam">{title}</b>
                  <span className="text-xs text-tinta/65">{hint}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-tinta/70">
            Didahului halaman sampul dan daftar isi. Tiap bagian satu halaman A4 dengan kotak
            Sorotan berisi temuan otomatis.
          </p>
        </div>
      ) : format === "pdf" ? (
        <div className="space-y-3">
          <p className="rounded-2xl bg-krem/60 p-4 text-sm leading-relaxed text-tinta/80">
            PDF dokumentasi berisi sampul (jumlah per status, mendesak, dan per wilayah) lalu satu
            halaman per laporan. Isinya tetap, jadi kolom tidak perlu dipilih. Paling banyak{" "}
            <b className="text-malam">{PDF_EXPORT_LIMIT} laporan</b> per berkas.
          </p>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-4 ring-1 ring-malam/10">
            <input
              type="checkbox"
              checked={photos}
              onChange={(e) => onPhotos(e.target.checked)}
              className="mt-0.5 size-4 accent-malam"
            />
            <ImageIcon className="mt-0.5 size-4 shrink-0 text-malam/60" aria-hidden="true" />
            <span className="text-sm leading-snug">
              <b className="text-malam">Sertakan foto</b>
              <span className="block text-tinta/70">
                Hingga 6 foto per laporan (versi bertanda air). Tanpa foto, berkas jauh lebih kecil.
              </span>
            </span>
          </label>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] 2xl:grid-cols-[minmax(0,1fr)_20rem]">
          <fieldset>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <legend className="text-xs font-bold tracking-wide text-tinta/70 uppercase">
                Kolom tersedia
              </legend>
              <span className="flex gap-3 text-xs font-bold">
                <button
                  type="button"
                  className="text-malam hover:underline"
                  onClick={() => onColumns(defaultColumns(dataset))}
                >
                  Bawaan
                </button>
                <button
                  type="button"
                  className="text-malam hover:underline"
                  onClick={() => onColumns(all.map((c) => c.key))}
                >
                  Semua
                </button>
                <button
                  type="button"
                  className="text-tinta/65 hover:text-ondel hover:underline"
                  onClick={() => onColumns([])}
                >
                  Kosongkan
                </button>
              </span>
            </div>
            <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 2xl:grid-cols-3">
              {groups.map((group) => (
                <div key={group}>
                  <p className="mb-1.5 text-sm font-extrabold text-malam">{group}</p>
                  <ul className="space-y-1">
                    {all
                      .filter((c) => c.group === group)
                      .map((c) => (
                        <li key={c.key}>
                          <label className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-sm text-tinta/85 hover:bg-malam/[0.04]">
                            <input
                              type="checkbox"
                              checked={columns.includes(c.key)}
                              onChange={() => toggle(c.key)}
                              className="size-4 accent-malam"
                            />
                            <span className="min-w-0 flex-1">{c.label}</span>
                            {c.personal && (
                              <span className="shrink-0 rounded-full bg-ondel/10 px-1.5 text-xs font-bold text-ondel">
                                Pribadi
                              </span>
                            )}
                          </label>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          </fieldset>

          {/* The chosen columns in file order; arrows move them. */}
          <div className="rounded-2xl bg-krem/50 p-4 ring-1 ring-malam/[0.06]">
            <p className="mb-2.5 flex items-baseline justify-between text-xs font-bold tracking-wide text-tinta/70 uppercase">
              Urutan kolom
              <span className="tracking-normal normal-case">{columns.length} dipilih</span>
            </p>
            {columns.length === 0 ? (
              <p className="py-8 text-center text-sm text-tinta/65">
                Pilih minimal satu kolom di sebelah kiri.
              </p>
            ) : (
              <ol className="scroll-quiet max-h-[22rem] space-y-1 overflow-y-auto pr-1">
                {columns.map((key, i) => (
                  <li
                    key={key}
                    className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-1.5 text-sm ring-1 ring-malam/[0.07]"
                  >
                    <span className="w-5 text-right text-xs font-bold text-tinta/50 tabular-nums">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-semibold text-malam">
                      {byKey.get(key)?.label ?? key}
                    </span>
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                      className="rounded-md p-1 text-tinta/60 hover:bg-malam/5 hover:text-malam disabled:opacity-25"
                      aria-label={`Naikkan ${byKey.get(key)?.label}`}
                    >
                      <ArrowUp className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={i === columns.length - 1}
                      onClick={() => move(i, 1)}
                      className="rounded-md p-1 text-tinta/60 hover:bg-malam/5 hover:text-malam disabled:opacity-25"
                      aria-label={`Turunkan ${byKey.get(key)?.label}`}
                    >
                      <ArrowDown className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggle(key)}
                      className="rounded-md p-1 text-tinta/60 hover:bg-ondel/10 hover:text-ondel"
                      aria-label={`Hapus kolom ${byKey.get(key)?.label}`}
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}

      {Object.keys(meta.orders).length > 0 && (
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <p className="mb-1.5 text-xs font-bold tracking-wide text-tinta/70 uppercase">
              Urutan baris
            </p>
            <Select
              aria-label="Urutan baris"
              value={order}
              onChange={(e) => onOrder(e.target.value)}
            >
              {Object.entries(meta.orders).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      )}

      {format !== "pdf" && personal.length > 0 && <PersonalNote columns={personal} />}
    </div>
  );
}

export function PersonalNote({ columns }: { columns: Column[] }) {
  return (
    <p className="flex gap-2.5 rounded-2xl bg-ondel/[0.06] p-4 text-sm leading-relaxed text-ondel-2 ring-1 ring-ondel/15 dark:text-[#ff9b9b]">
      <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        Berkas akan memuat data pribadi ({columns.map((c) => c.label.toLowerCase()).join(", ")}).
        Simpan dan bagikan hanya kepada yang berwenang. Setiap ekspor tercatat di log audit.
      </span>
    </p>
  );
}
