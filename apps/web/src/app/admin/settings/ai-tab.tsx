"use client";

import { AI_MODELS, type AiSettingsView } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  Check,
  CircleAlert,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  PlugZap,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass, Spinner } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

const MODEL_LABEL: Record<string, string> = {
  "deepseek-flash": "DeepSeek Flash (cepat, hemat, disarankan)",
  "deepseek-v4-pro": "DeepSeek V4 Pro (lebih dalam, lebih mahal)",
};

/** Toggle with a label and a line of explanation. */
export function Switch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl bg-krem/50 p-4 ring-1 ring-malam/[0.06]">
      <span>
        <b className="block text-sm text-malam">{label}</b>
        <span className="text-sm text-tinta/70">{hint}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative mt-1 h-6 w-11 shrink-0 rounded-full bg-malam/20 transition peer-checked:bg-kelapa peer-focus-visible:ring-2 peer-focus-visible:ring-emas after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5"
      />
    </label>
  );
}

/** Weekly AI analysis: DeepSeek key, model, what may be sent, test and run again. */
export function AiTab() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const stored = useQuery(orpc.admin.settings.ai.queryOptions());
  const save = useMutation(orpc.admin.settings.saveAi.mutationOptions());
  const reveal = useMutation(orpc.admin.settings.revealAiKey.mutationOptions());
  const test = useMutation(orpc.admin.settings.testAi.mutationOptions());
  const run = useMutation(orpc.admin.settings.runAi.mutationOptions());

  const [form, setForm] = useState<Pick<
    AiSettingsView,
    "enabled" | "model" | "agencyModel" | "includeExcerpts" | "minReports" | "prices" | "lowBalance"
  > | null>(null);
  const [newKey, setNewKey] = useState("");
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    if (stored.data && !form)
      setForm({
        enabled: stored.data.enabled,
        model: stored.data.model,
        agencyModel: stored.data.agencyModel,
        includeExcerpts: stored.data.includeExcerpts,
        minReports: stored.data.minReports,
        prices: stored.data.prices,
        lowBalance: stored.data.lowBalance,
      });
  }, [stored.data, form]);

  if (!form || !stored.data)
    return stored.isError ? (
      <ErrorState error={stored.error} onRetry={() => stored.refetch()} />
    ) : (
      <div className="rounded-2xl bg-white ring-1 ring-malam/[0.07]">
        <ListSkeleton label="pengaturan AI" count={3} />
      </div>
    );
  const s = stored.data;

  async function persist(apiKey?: string) {
    if (!form) return;
    try {
      const next = await save.mutateAsync({
        ...form,
        model: form.model as (typeof AI_MODELS)[number],
        agencyModel: form.agencyModel as (typeof AI_MODELS)[number],
        apiKey,
      });
      queryClient.setQueryData(orpc.admin.settings.ai.queryKey(), next);
      setNewKey("");
      setShown(null);
      toast.show(apiKey === "" ? "Kunci API dihapus." : "Pengaturan AI disimpan.");
    } catch (e) {
      toast.show(apiErrorMessage(e));
    }
  }

  async function toggleShow() {
    if (shown) return setShown(null);
    const { apiKey } = await reveal.mutateAsync({});
    setShown(apiKey);
  }

  async function copyKey() {
    const key = shown ?? (await reveal.mutateAsync({})).apiKey;
    if (!key) return;
    await navigator.clipboard?.writeText(key).catch(() => {});
    toast.show("Kunci API disalin.");
  }

  const status = s.lastRun;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <Card icon={KeyRound} title="Kunci API DeepSeek" subtitle="Disimpan terenkripsi di server">
          {s.hasKey ? (
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-xl bg-krem/60 px-4 py-3 font-mono text-sm text-malam ring-1 ring-malam/10">
                {shown ?? `sk-••••••••••••••••••••••••${s.keyTail ?? ""}`}
              </code>
              <button
                type="button"
                onClick={toggleShow}
                className={buttonClass.secondary}
                title={shown ? "Sembunyikan" : "Tampilkan (tercatat di log audit)"}
              >
                {reveal.isPending ? (
                  <Spinner className="size-4" />
                ) : shown ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
                {shown ? "Sembunyikan" : "Tampilkan"}
              </button>
              <button type="button" onClick={copyKey} className={buttonClass.secondary}>
                <Copy className="size-4" aria-hidden="true" /> Salin
              </button>
              <button
                type="button"
                onClick={() => persist("")}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-ondel ring-1 ring-ondel/25 hover:bg-ondel/5"
              >
                <Trash2 className="size-4" aria-hidden="true" /> Hapus
              </button>
            </div>
          ) : (
            <p className="mb-3 flex items-center gap-2 text-sm text-tinta/75">
              <CircleAlert className="size-4 text-emas" aria-hidden="true" />
              Belum ada kunci. Tanpa kunci, ringkasan mingguan memakai templat kalimat.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <input
              type="password"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              placeholder={
                s.hasKey ? "Tempel kunci baru untuk mengganti" : "Tempel kunci API (sk-...)"
              }
              autoComplete="off"
              className={cn(inputClass, "min-w-64 flex-1 py-2.5 font-mono text-sm")}
            />
            <button
              type="button"
              disabled={!newKey.trim() || test.isPending}
              onClick={async () => {
                const r = await test.mutateAsync({ apiKey: newKey.trim() });
                toast.show(r.message);
              }}
              className={buttonClass.secondary}
            >
              <PlugZap className="size-4" aria-hidden="true" /> Uji
            </button>
            <button
              type="button"
              disabled={!newKey.trim() || save.isPending}
              onClick={() => persist(newKey.trim())}
              className={buttonClass.primary}
            >
              <Save className="size-4" aria-hidden="true" /> Simpan kunci
            </button>
          </div>
          <p className="mt-3 text-xs text-tinta/60">
            Buat kunci di platform.deepseek.com. Setiap kali kunci ditampilkan atau disalin,
            tercatat di log audit.
          </p>
        </Card>

        <Card icon={Bot} title="Analisis mingguan" subtitle="Ditulis setiap Senin pukul 06.00 WIB">
          <div className="space-y-4">
            <Switch
              checked={form.enabled}
              onChange={(enabled) => setForm({ ...form, enabled })}
              label="Gunakan AI untuk analisis mingguan"
              hint="Bila mati atau gagal, ringkasan memakai templat kalimat dari angka yang sama."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-sm font-bold text-malam">Model analisis mingguan</p>
                <Select
                  aria-label="Model analisis mingguan"
                  value={form.model}
                  onChange={(e) => setForm({ ...form, model: e.target.value })}
                >
                  {AI_MODELS.map((m) => (
                    <option key={m} value={m}>
                      {MODEL_LABEL[m] ?? m}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <p className="mb-1.5 text-sm font-bold text-malam">Model brief instansi & isu</p>
                <Select
                  aria-label="Model brief instansi dan isu"
                  value={form.agencyModel}
                  onChange={(e) => setForm({ ...form, agencyModel: e.target.value })}
                >
                  {AI_MODELS.map((m) => (
                    <option key={m} value={m}>
                      {MODEL_LABEL[m] ?? m}
                    </option>
                  ))}
                </Select>
                <p className="mt-1.5 text-xs text-tinta/65">
                  Brief instansi (sekali sepekan) dan nama isu (beberapa kali sehari); model hemat
                  cukup.
                </p>
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-bold text-malam">
                Minimal laporan untuk memakai AI
              </p>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={form.minReports}
                  onChange={(e) =>
                    setForm({ ...form, minReports: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className={cn(inputClass, "w-28 py-2.5 text-sm")}
                />
                <span className="text-sm text-tinta/70">
                  laporan per pekan per wilayah. Di bawahnya cukup ringkasan templat, tanpa biaya
                  AI. Brief instansi tetap memakai AI di bawah angka ini bila ada titik rawan,
                  laporan mendesak, atau kenaikan.
                </span>
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-bold text-malam">
                Harga per 1 juta token (USD), untuk perkiraan biaya
              </p>
              <div className="overflow-hidden rounded-2xl ring-1 ring-malam/10">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#eef1f7] text-left text-xs font-bold text-tinta/70 [&_th]:px-3 [&_th]:py-2">
                      <th>Model</th>
                      <th>Input (cache miss)</th>
                      <th>Input (cache hit)</th>
                      <th>Output</th>
                    </tr>
                  </thead>
                  <tbody>
                    {AI_MODELS.map((m) => (
                      <tr key={m} className="border-t border-malam/[0.06]">
                        <td className="px-3 py-2 font-semibold text-malam">{m}</td>
                        {(["inputMiss", "inputHit", "output"] as const).map((k) => (
                          <td key={k} className="px-3 py-2">
                            <input
                              type="number"
                              min={0}
                              step="0.001"
                              aria-label={`${m} ${k}`}
                              value={form.prices[m]?.[k] ?? 0}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  prices: {
                                    ...form.prices,
                                    [m]: {
                                      inputMiss: form.prices[m]?.inputMiss ?? 0,
                                      inputHit: form.prices[m]?.inputHit ?? 0,
                                      output: form.prices[m]?.output ?? 0,
                                      [k]: Math.max(0, Number(e.target.value) || 0),
                                    },
                                  },
                                })
                              }
                              className={cn(inputClass, "w-28 px-3 py-1.5 text-sm tabular-nums")}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-1.5 text-xs text-tinta/60">
                Bawaan: harga jam sibuk menurut sumber per Desember 2026. Periksa halaman harga
                resmi DeepSeek bila berubah. Pengeluaran nyata tetap terlihat dari riwayat saldo.
              </p>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-bold text-malam">Peringatan saldo rendah</p>
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-tinta/70">USD</span>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={form.lowBalance}
                  onChange={(e) =>
                    setForm({ ...form, lowBalance: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className={cn(inputClass, "w-28 py-2.5 text-sm")}
                />
                <span className="text-sm text-tinta/70">
                  Halaman Biaya AI memberi peringatan di bawah saldo ini.
                </span>
              </div>
            </div>
            <Switch
              checked={form.includeExcerpts}
              onChange={(includeExcerpts) => setForm({ ...form, includeExcerpts })}
              label="Kirim cuplikan laporan (disamarkan)"
              hint="Hingga 12 cuplikan judul dan uraian terbaru, nomor dan email disamarkan. Analisis lebih tajam, tetapi isi laporan terkirim ke server DeepSeek di luar negeri. Bila mati, hanya angka agregat yang dikirim."
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => persist()}
                className={buttonClass.primary}
              >
                {save.isPending ? (
                  <Spinner className="size-4" />
                ) : (
                  <Save className="size-4" aria-hidden="true" />
                )}
                Simpan pengaturan
              </button>
            </div>
          </div>
        </Card>
      </div>

      <aside className="space-y-6">
        <section className="overflow-hidden rounded-3xl bg-malam p-6 text-white">
          <p className="flex items-center gap-2 font-extrabold">
            <ShieldCheck className="size-5 text-emas" aria-hidden="true" /> Status
          </p>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-white/65">Kunci API</dt>
              <dd className="font-bold">{s.hasKey ? `Tersimpan (…${s.keyTail})` : "Belum ada"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-white/65">AI</dt>
              <dd className="font-bold">{s.enabled ? "Aktif" : "Nonaktif"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-white/65">Data dikirim</dt>
              <dd className="text-right font-bold">
                {s.includeExcerpts ? "Angka + cuplikan" : "Angka agregat saja"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-white/65">AI dipakai bila</dt>
              <dd className="font-bold">≥ {s.minReports} laporan/pekan</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-white/65">Brief instansi</dt>
              <dd className="text-right font-bold">
                {MODEL_LABEL[s.agencyModel] ?? s.agencyModel}
              </dd>
            </div>
          </dl>
          {status && (
            <div
              className={cn(
                "mt-5 rounded-2xl p-3.5 text-sm ring-1",
                status.ok ? "bg-kelapa/15 ring-kelapa/30" : "bg-ondel/15 ring-ondel/30",
              )}
            >
              <p className="flex items-center gap-1.5 font-bold">
                {status.ok ? (
                  <Check className="size-4 text-[#7ee2b8]" aria-hidden="true" />
                ) : (
                  <CircleAlert className="size-4 text-[#ff9b9b]" aria-hidden="true" />
                )}
                Jalan terakhir{" "}
                {new Date(status.at).toLocaleString("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "Asia/Jakarta",
                })}{" "}
                WIB
              </p>
              <p className="mt-1 text-white/75">{status.message}</p>
            </div>
          )}
          <div className="mt-5 grid gap-2">
            <button
              type="button"
              disabled={!s.hasKey || test.isPending}
              onClick={async () => toast.show((await test.mutateAsync({})).message)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold ring-1 ring-white/15 transition hover:bg-white/15 disabled:opacity-50"
            >
              {test.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <PlugZap className="size-4" aria-hidden="true" />
              )}
              Uji koneksi
            </button>
            <button
              type="button"
              disabled={!s.hasKey || !s.enabled || run.isPending}
              onClick={async () => {
                await run.mutateAsync({});
                toast.show(
                  "Analisis pekan lalu sedang ditulis ulang. Selesai dalam beberapa menit.",
                );
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emas px-4 py-2.5 text-sm font-bold text-malam transition hover:bg-emas-2 disabled:opacity-50"
            >
              {run.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <RefreshCw className="size-4" aria-hidden="true" />
              )}
              Tulis ulang analisis pekan lalu
            </button>
          </div>
        </section>
      </aside>
      <Toast message={toast.message} />
    </div>
  );
}
