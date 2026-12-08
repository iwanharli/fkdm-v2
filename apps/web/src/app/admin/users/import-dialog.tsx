"use client";

import type { ImportUsersInput, ImportUsersResult } from "@fkdm/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CircleAlert,
  CircleCheck,
  Download,
  FileSpreadsheet,
  RotateCcw,
  TriangleAlert,
  Upload,
} from "lucide-react";
import { type DragEvent, useRef, useState } from "react";
import { buttonClass, Dialog } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/form";
import { orpc } from "@/lib/api";
import { nf } from "@/lib/format";
import {
  buildResultFile,
  buildTemplate,
  downloadBlob,
  ImportFileError,
  readUsersFile,
} from "@/lib/user-import-excel";
import { cn } from "@/lib/utils";

type Rows = ImportUsersInput["rows"];
type State =
  | { step: "pick" }
  | { step: "checked"; file: string; rows: Rows; check: ImportUsersResult }
  | { step: "done"; rows: Rows; result: ImportUsersResult };

const today = () => new Date().toISOString().slice(0, 10);

/** Bulk create users from the Excel template: download, fill, upload, review, import. */
export function ImportUsersDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ step: "pick" });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<"template" | "read" | null>(null);
  const [dragging, setDragging] = useState(false);
  const run = useMutation(orpc.admin.users.import.mutationOptions());

  async function downloadTemplate() {
    setBusy("template");
    setError(undefined);
    try {
      const regions = await qc.fetchQuery({
        ...orpc.admin.users.regionOptions.queryOptions(),
        staleTime: Infinity,
      });
      downloadBlob(await buildTemplate(regions), "template-impor-pengguna-fkdm.xlsx");
    } catch {
      setError("Template gagal dibuat. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    setBusy("read");
    try {
      const rows = await readUsersFile(file);
      const check = await run.mutateAsync({ rows, dryRun: true });
      setState({ step: "checked", file: file.name, rows, check });
    } catch (e) {
      setError(
        e instanceof ImportFileError
          ? e.message
          : ((e as Error).message ?? "Gagal memeriksa file."),
      );
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  }

  async function commit() {
    if (state.step !== "checked") return;
    setError(undefined);
    const ok = new Set(state.check.rows.filter((r) => !r.errors.length).map((r) => r.row));
    const rows = state.rows.filter((r) => ok.has(r.row));
    try {
      const result = await run.mutateAsync({ rows, dryRun: false });
      setState({ step: "done", rows, result });
      onDone(`${nf.format(result.created)} pengguna berhasil diimpor.`);
    } catch (e) {
      setError((e as Error).message ?? "Impor gagal. Coba lagi.");
    }
  }

  async function downloadResult() {
    if (state.step !== "done") return;
    downloadBlob(
      await buildResultFile(state.rows, state.result),
      `akun-pengguna-baru-${today()}.xlsx`,
    );
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files[0]);
  };

  const footer =
    state.step === "checked" ? (
      <>
        <button
          type="button"
          className={buttonClass.secondary}
          onClick={() => setState({ step: "pick" })}
        >
          <RotateCcw className="size-4" aria-hidden="true" /> Pilih file lain
        </button>
        <button
          type="button"
          className={buttonClass.primary}
          onClick={commit}
          disabled={run.isPending || !state.check.rows.some((r) => !r.errors.length)}
        >
          {run.isPending && <Spinner className="size-4" />} Impor{" "}
          {nf.format(state.check.rows.filter((r) => !r.errors.length).length)} pengguna
        </button>
      </>
    ) : state.step === "done" ? (
      <>
        <button type="button" className={buttonClass.secondary} onClick={onClose}>
          Selesai
        </button>
        <button type="button" className={buttonClass.primary} onClick={downloadResult}>
          <Download className="size-4" aria-hidden="true" /> Unduh daftar akun
        </button>
      </>
    ) : (
      <button type="button" className={buttonClass.secondary} onClick={onClose}>
        Batal
      </button>
    );

  return (
    <Dialog
      open
      onClose={onClose}
      title="Impor pengguna dari Excel"
      description="Tambah banyak akun sekaligus memakai template."
      size="lg"
      footer={footer}
    >
      {state.step === "pick" && (
        <div className="space-y-5">
          <ol className="grid gap-3 sm:grid-cols-3">
            {[
              ["Unduh template", "Sudah berisi daftar peran dan seluruh wilayah Jakarta."],
              ["Isi data", "Satu baris satu orang. Sandi kosong dibuatkan acak."],
              ["Unggah", "Setiap baris diperiksa dulu sebelum disimpan."],
            ].map(([title, text], i) => (
              <li key={title} className="rounded-2xl bg-krem/60 p-4">
                <span className="flex size-7 items-center justify-center rounded-full bg-malam text-xs font-extrabold text-emas">
                  {i + 1}
                </span>
                <p className="mt-2 text-sm font-bold text-malam">{title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-tinta/60">{text}</p>
              </li>
            ))}
          </ol>

          <button
            type="button"
            onClick={downloadTemplate}
            disabled={busy !== null}
            className={cn(buttonClass.secondary, "w-full")}
          >
            {busy === "template" ? (
              <Spinner className="size-4" />
            ) : (
              <FileSpreadsheet className="size-4 text-[#1d6b4c]" aria-hidden="true" />
            )}
            Unduh template Excel
          </button>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed px-6 py-10 text-center transition",
              dragging
                ? "border-ondel bg-ondel/5"
                : "border-malam/15 hover:border-malam/35 hover:bg-krem/40",
              busy && "pointer-events-none opacity-60",
            )}
          >
            {busy === "read" ? (
              <Spinner className="size-8 text-malam" />
            ) : (
              <Upload className="size-8 text-malam/50" aria-hidden="true" />
            )}
            <span className="font-bold text-malam">
              {busy === "read" ? "Memeriksa data…" : "Tarik file ke sini atau klik untuk memilih"}
            </span>
            <span className="text-xs text-tinta/55">.xlsx, maksimal 500 baris</span>
            <input
              ref={input}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={(e) => pick(e.target.files?.[0])}
            />
          </label>
        </div>
      )}

      {state.step === "checked" && (
        <CheckSummary file={state.file} rows={state.rows} check={state.check} />
      )}

      {state.step === "done" && (
        <div className="py-4 text-center">
          <CircleCheck className="mx-auto size-12 text-kelapa" aria-hidden="true" />
          <p className="mt-3 text-lg font-extrabold text-malam">
            {nf.format(state.result.created)} pengguna dibuat
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-tinta/65">
            Unduh daftar akun untuk melihat ID Anggota dan sandi acak. Sandi acak hanya tersedia
            sekarang; simpan file ini dengan aman dan sampaikan ke masing-masing pengguna.
          </p>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl bg-ondel/[0.07] px-4 py-3 text-sm font-semibold text-ondel-2"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {error}
        </p>
      )}
    </Dialog>
  );
}

function CheckSummary({
  file,
  rows,
  check,
}: {
  file: string;
  rows: Rows;
  check: ImportUsersResult;
}) {
  const byRow = new Map(rows.map((r) => [r.row, r]));
  const bad = check.rows.filter((r) => r.errors.length);
  const good = check.rows.length - bad.length;
  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 text-sm text-tinta/65">
        <FileSpreadsheet className="size-4 text-[#1d6b4c]" aria-hidden="true" />
        <span className="truncate font-semibold text-malam">{file}</span> ·{" "}
        {nf.format(check.rows.length)} baris
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-kelapa/10 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-[#1d6b4c]">
            <CircleCheck className="size-4" aria-hidden="true" /> Siap diimpor
          </p>
          <p className="mt-1 text-2xl font-extrabold text-malam tabular-nums">{nf.format(good)}</p>
        </div>
        <div className={cn("rounded-2xl p-4", bad.length ? "bg-ondel/[0.07]" : "bg-malam/[0.03]")}>
          <p
            className={cn(
              "flex items-center gap-1.5 text-xs font-bold",
              bad.length ? "text-ondel-2" : "text-tinta/50",
            )}
          >
            <TriangleAlert className="size-4" aria-hidden="true" /> Bermasalah, dilewati
          </p>
          <p className="mt-1 text-2xl font-extrabold text-malam tabular-nums">
            {nf.format(bad.length)}
          </p>
        </div>
      </div>

      {bad.length > 0 && (
        <div className="overflow-hidden rounded-2xl ring-1 ring-malam/10">
          <div className="scroll-quiet max-h-72 overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-krem text-xs font-bold tracking-wide text-tinta/55 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Baris</th>
                  <th className="px-4 py-2.5">Pengguna</th>
                  <th className="px-4 py-2.5">Masalah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-malam/[0.06]">
                {bad.map((r) => {
                  const src = byRow.get(r.row);
                  return (
                    <tr key={r.row} className="align-top">
                      <td className="px-4 py-2.5 font-mono text-xs text-tinta/60">{r.row}</td>
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-malam">{src?.name || "-"}</p>
                        <p className="text-xs text-tinta/50">{src?.email || "-"}</p>
                      </td>
                      <td className="px-4 py-2.5">
                        <ul className="space-y-0.5 text-xs text-ondel-2">
                          {r.errors.map((e) => (
                            <li key={e}>• {e}</li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {bad.length > 0 && good > 0 && (
        <p className="text-xs text-tinta/55">
          Perbaiki baris bermasalah di Excel lalu unggah ulang, atau lanjutkan impor baris yang
          sudah benar saja.
        </p>
      )}
    </div>
  );
}
