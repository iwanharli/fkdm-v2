"use client";

import {
  defaultExportColumns,
  type ExportColumnKey,
  exportColumns,
  PDF_EXPORT_LIMIT,
  type ReportsListInput,
  SHEET_EXPORT_LIMIT,
} from "@fkdm/shared";
import { Download, FileSpreadsheet, FileText, Sheet, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { buttonClass, Dialog } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/form";
import { downloadFromApi } from "@/lib/download";
import { nf } from "@/lib/format";
import { cn } from "@/lib/utils";

type Format = "xlsx" | "csv" | "pdf";

const FORMATS = [
  { value: "xlsx", label: "Excel", hint: "Tabel siap olah, bisa difilter", icon: FileSpreadsheet },
  { value: "csv", label: "CSV", hint: "Untuk sistem atau aplikasi lain", icon: Sheet },
  {
    value: "pdf",
    label: "PDF dokumentasi",
    hint: "Ringkasan + tiap laporan dengan foto",
    icon: FileText,
  },
] as const;

const GROUPS = [...new Set(exportColumns.map((c) => c.group))];

/** Download the reports matching the current list filters. */
export function ExportDialog({
  open,
  onClose,
  filters,
  total,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  /** The list's filters, without paging. */
  filters: Omit<ReportsListInput, "page" | "pageSize">;
  /** Reports matching them (from the list). */
  total: number | null;
  onDone: (message: string) => void;
}) {
  const [format, setFormat] = useState<Format>("xlsx");
  const [columns, setColumns] = useState<Set<ExportColumnKey>>(new Set(defaultExportColumns));
  const [photos, setPhotos] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const limit = format === "pdf" ? PDF_EXPORT_LIMIT : SHEET_EXPORT_LIMIT;
  const toggle = (key: ExportColumnKey) =>
    setColumns((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const personal = exportColumns.filter((c) => "personal" in c && columns.has(c.key));

  async function run() {
    setBusy(true);
    setError(null);
    try {
      await downloadFromApi("/exports/reports", {
        body: {
          format,
          filters,
          // Keep the sheet's column order, whatever order they were ticked in.
          columns: exportColumns.map((c) => c.key).filter((k) => columns.has(k)),
          photos,
        },
      });
      onDone(format === "pdf" ? "PDF dokumentasi diunduh." : "Data laporan diunduh.");
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Ekspor laporan"
      description={
        total === null ? (
          "Mengikuti filter yang sedang aktif."
        ) : (
          <>
            <b className="text-malam">{nf.format(total)} laporan</b> sesuai filter yang sedang aktif
            {total > limit && (
              <span className="text-ondel">
                {" "}
                · hanya {nf.format(limit)} pertama yang{" "}
                {format === "pdf" ? "dimuat di PDF" : "diekspor"}
              </span>
            )}
          </>
        )
      }
      footer={
        <>
          {error && (
            <p role="alert" className="mr-auto self-center text-sm font-semibold text-ondel">
              {error}
            </p>
          )}
          <button type="button" className={buttonClass.secondary} onClick={onClose}>
            Batal
          </button>
          <button
            type="button"
            className={buttonClass.primary}
            disabled={busy || total === 0 || (format !== "pdf" && !columns.size)}
            onClick={run}
          >
            {busy ? (
              <Spinner className="size-4" />
            ) : (
              <Download className="size-4" aria-hidden="true" />
            )}
            {busy ? "Menyiapkan berkas…" : "Unduh"}
          </button>
        </>
      }
    >
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-malam">Format</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {FORMATS.map((f) => (
            <label
              key={f.value}
              className={cn(
                "flex cursor-pointer gap-3 rounded-2xl p-3.5 ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emas",
                format === f.value
                  ? "bg-malam text-white ring-malam"
                  : "ring-malam/15 hover:ring-malam/35",
              )}
            >
              <input
                type="radio"
                name="format"
                value={f.value}
                checked={format === f.value}
                onChange={() => setFormat(f.value)}
                className="sr-only"
              />
              <f.icon
                className={cn(
                  "size-5 shrink-0",
                  format === f.value ? "text-emas" : "text-malam/60",
                )}
                aria-hidden="true"
              />
              <span className="leading-tight">
                <span className="block text-sm font-bold">{f.label}</span>
                <span
                  className={cn(
                    "mt-0.5 block text-xs",
                    format === f.value ? "text-white/70" : "text-tinta/55",
                  )}
                >
                  {f.hint}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {format === "pdf" ? (
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl bg-krem/60 p-4">
          <input
            type="checkbox"
            checked={photos}
            onChange={(e) => setPhotos(e.target.checked)}
            className="mt-0.5 size-4 accent-malam"
          />
          <span className="text-sm leading-snug">
            <b className="text-malam">Sertakan foto</b>
            <span className="block text-tinta/60">
              Hingga 6 foto per laporan. Tanpa foto, berkas jauh lebih kecil.
            </span>
          </span>
        </label>
      ) : (
        <fieldset className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <legend className="text-sm font-bold text-malam">
              Kolom <span className="font-normal text-tinta/50">({columns.size} dipilih)</span>
            </legend>
            <span className="flex gap-3 text-xs font-semibold">
              <button
                type="button"
                className="text-ondel hover:underline"
                onClick={() => setColumns(new Set(defaultExportColumns))}
              >
                Bawaan
              </button>
              <button
                type="button"
                className="text-tinta/55 hover:text-malam hover:underline"
                onClick={() => setColumns(new Set())}
              >
                Kosongkan
              </button>
            </span>
          </div>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
            {GROUPS.map((group) => (
              <div key={group}>
                <p className="mb-1.5 text-[11px] font-bold tracking-wide text-tinta/45 uppercase">
                  {group}
                </p>
                <ul className="space-y-1">
                  {exportColumns
                    .filter((c) => c.group === group)
                    .map((c) => (
                      <li key={c.key}>
                        <label className="flex cursor-pointer items-center gap-2 text-sm text-tinta/85">
                          <input
                            type="checkbox"
                            checked={columns.has(c.key)}
                            onChange={() => toggle(c.key)}
                            className="size-4 accent-malam"
                          />
                          {c.label}
                          {"personal" in c && (
                            <span className="rounded-full bg-ondel/10 px-1.5 text-[10px] font-bold text-ondel">
                              Data pribadi
                            </span>
                          )}
                        </label>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
          {personal.length > 0 && (
            <p className="mt-4 flex gap-2.5 rounded-2xl bg-ondel/[0.06] p-3.5 text-sm text-ondel-2 ring-1 ring-ondel/15">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Berkas akan memuat {personal.map((c) => c.label.toLowerCase()).join(" dan ")}.
                Simpan dan bagikan hanya kepada yang berwenang. Setiap ekspor tercatat.
              </span>
            </p>
          )}
        </fieldset>
      )}
    </Dialog>
  );
}
