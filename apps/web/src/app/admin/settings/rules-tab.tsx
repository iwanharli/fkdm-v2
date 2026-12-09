"use client";

import { DEFAULT_RULES, type ReviewRules, reviewRules } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Field, Input, Spinner } from "@/components/ui/form";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";

type Path = "sla.high" | "sla.normal" | "spike.min" | "spike.ratio" | "rise.min" | "rise.ratio";

const get = (r: ReviewRules, path: Path) => {
  const [group, key] = path.split(".") as [keyof ReviewRules, string];
  return (r[group] as Record<string, number>)[key];
};
const put = (r: ReviewRules, path: Path, value: number): ReviewRules => {
  const [group, key] = path.split(".") as [keyof ReviewRules, string];
  return { ...r, [group]: { ...r[group], [key]: value } };
};

/** Review deadlines and early-warning thresholds (location rules stay fixed in code). */
export function RulesTab() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const stored = useQuery(orpc.admin.settings.rules.queryOptions());
  const save = useMutation(orpc.admin.settings.saveRules.mutationOptions());
  const [rules, setRules] = useState<ReviewRules | null>(null);
  useEffect(() => {
    if (stored.data && !rules) setRules(stored.data);
  }, [stored.data, rules]);

  if (!rules)
    return stored.isError ? (
      <ErrorState error={stored.error} onRetry={() => stored.refetch()} />
    ) : (
      <div className="rounded-2xl bg-white ring-1 ring-malam/[0.07]">
        <ListSkeleton label="aturan" count={3} />
      </div>
    );

  const checked = reviewRules.safeParse(rules);
  const errors = new Map<string, string>();
  if (!checked.success)
    for (const issue of checked.error.issues) {
      const key = issue.path.join(".");
      if (!errors.has(key)) errors.set(key, issue.message);
    }

  const number = (path: Path, label: string, unit: string, hint: string, step = 1) => (
    <Field label={label} htmlFor={`rule-${path}`} hint={hint} error={errors.get(path)}>
      <div className="relative">
        <Input
          id={`rule-${path}`}
          type="number"
          inputMode="decimal"
          step={step}
          value={Number.isNaN(get(rules, path)) ? "" : get(rules, path)}
          onChange={(e) => setRules(put(rules, path, e.target.valueAsNumber))}
          aria-invalid={errors.has(path) || undefined}
          className="pr-20"
        />
        <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-tinta/65">
          {unit}
        </span>
      </div>
    </Field>
  );

  return (
    <section className="max-w-3xl rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
      <header className="border-b border-malam/[0.07] px-5 py-4">
        <h2 className="font-extrabold text-malam">Tenggat tinjau & peringatan dini</h2>
        <p className="text-sm text-tinta/65">
          Berlaku untuk antrean, Kinerja Wilayah, eskalasi, ringkasan harian, dan Peringatan Dini.
          Aturan lokasi pelapor tidak diatur di sini.
        </p>
      </header>
      <div className="space-y-6 p-5">
        <fieldset className="min-w-0 space-y-3">
          <legend className="mb-1 text-sm font-extrabold text-malam">Tenggat tinjau</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {number(
              "sla.high",
              "Laporan mendesak",
              "jam",
              "Lewat dari ini, laporan dieskalasi ke petugas provinsi.",
            )}
            {number(
              "sla.normal",
              "Laporan biasa",
              "jam",
              "Lewat dari ini, laporan ditandai terlambat.",
            )}
          </div>
        </fieldset>
        <fieldset className="min-w-0 space-y-3">
          <legend className="mb-1 text-sm font-extrabold text-malam">Lonjakan</legend>
          <p className="text-xs text-tinta/65">
            Laporan satu bidang di satu kecamatan dalam 7 hari, dibanding rata-rata 4 minggu
            sebelumnya. Lonjakan memicu notifikasi ke petugas.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {number("spike.min", "Minimal laporan", "laporan", "Dalam 7 hari terakhir.")}
            {number(
              "spike.ratio",
              "Minimal kelipatan",
              "× biasa",
              "Dibanding rata-rata mingguan.",
              0.1,
            )}
          </div>
        </fieldset>
        <fieldset className="min-w-0 space-y-3">
          <legend className="mb-1 text-sm font-extrabold text-malam">Naik</legend>
          <p className="text-xs text-tinta/65">
            Tanda lebih ringan, hanya tampil di halaman Peringatan Dini.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {number("rise.min", "Minimal laporan", "laporan", "Dalam 7 hari terakhir.")}
            {number(
              "rise.ratio",
              "Minimal kelipatan",
              "× biasa",
              "Dibanding rata-rata mingguan.",
              0.1,
            )}
          </div>
        </fieldset>
      </div>
      <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-malam/[0.07] px-5 py-4">
        {save.error && (
          <p role="alert" className="mr-auto text-sm font-semibold text-ondel">
            {apiErrorMessage(save.error)}
          </p>
        )}
        <button
          type="button"
          className={buttonClass.secondary}
          onClick={() => setRules(DEFAULT_RULES)}
        >
          <RotateCcw className="size-4" aria-hidden="true" /> Nilai bawaan
        </button>
        <button
          type="button"
          className={buttonClass.primary}
          disabled={save.isPending || !checked.success}
          onClick={async () => {
            if (!checked.success) return;
            await save.mutateAsync(checked.data);
            await queryClient.invalidateQueries({ queryKey: orpc.admin.key() });
            toast.show("Aturan disimpan.");
          }}
        >
          {save.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}{" "}
          Simpan
        </button>
      </footer>
      <Toast message={toast.message} />
    </section>
  );
}
