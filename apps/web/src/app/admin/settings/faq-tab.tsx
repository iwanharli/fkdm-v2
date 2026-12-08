"use client";

import { DEFAULT_FAQ, type FaqItem, faqItem } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass, Spinner } from "@/components/ui/form";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

/** The questions and answers on the public help page, in display order. */
export function FaqTab() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const settings = useQuery(orpc.admin.settings.get.queryOptions());
  const save = useMutation(orpc.admin.content.saveFaq.mutationOptions());
  const [items, setItems] = useState<FaqItem[] | null>(null);
  useEffect(() => {
    if (settings.data && !items) setItems(settings.data.faqs);
  }, [settings.data, items]);

  if (!items)
    return (
      <>
        {settings.isError ? (
          <ErrorState error={settings.error} onRetry={() => settings.refetch()} />
        ) : (
          <div className="rounded-2xl bg-white ring-1 ring-malam/[0.07]">
            <ListSkeleton label="pertanyaan bantuan" count={4} />
          </div>
        )}
      </>
    );

  const errors = items.map((it) => {
    const r = faqItem.safeParse(it);
    return r.success ? null : r.error.issues[0]?.message;
  });
  const update = (i: number, patch: Partial<FaqItem>) =>
    setItems((list) => list?.map((it, j) => (j === i ? { ...it, ...patch } : it)) ?? null);
  const move = (i: number, by: number) =>
    setItems((list) => {
      if (!list) return list;
      const next = [...list];
      const [it] = next.splice(i, 1);
      if (it) next.splice(i + by, 0, it);
      return next;
    });

  return (
    <section className="rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-malam/[0.07] px-5 py-4">
        <div>
          <h2 className="font-extrabold text-malam">Pertanyaan yang sering diajukan</h2>
          <p className="text-sm text-tinta/55">
            Tampil di halaman{" "}
            <a
              href="/bantuan"
              target="_blank"
              rel="noopener"
              className="font-semibold text-ondel hover:underline"
            >
              /bantuan
            </a>{" "}
            sesuai urutan ini. Perubahan tampil dalam beberapa menit.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className={buttonClass.secondary}
            onClick={() => setItems(DEFAULT_FAQ)}
          >
            <RotateCcw className="size-4" aria-hidden="true" /> Isi bawaan
          </button>
          <button
            type="button"
            className={buttonClass.primary}
            disabled={save.isPending || errors.some(Boolean) || !items.length}
            onClick={async () => {
              await save.mutateAsync(items);
              await queryClient.invalidateQueries({ queryKey: orpc.admin.settings.key() });
              toast.show("Bantuan disimpan.");
            }}
          >
            {save.isPending ? (
              <Spinner className="size-4" />
            ) : (
              <Save className="size-4" aria-hidden="true" />
            )}{" "}
            Simpan
          </button>
        </div>
      </header>
      {save.error && (
        <p role="alert" className="px-5 pt-4 text-sm font-semibold text-ondel">
          {apiErrorMessage(save.error)}
        </p>
      )}
      <ol className="space-y-3 p-5">
        {items.map((it, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: rows are edited in place; their text is the content
          <li key={i} className="rounded-2xl bg-krem/40 p-4 ring-1 ring-malam/[0.06]">
            <div className="flex items-start gap-3">
              <span className="mt-2.5 w-6 shrink-0 text-right text-sm font-bold text-tinta/60 tabular-nums">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  aria-label={`Pertanyaan ${i + 1}`}
                  value={it.question}
                  onChange={(e) => update(i, { question: e.target.value })}
                  placeholder="Tuliskan pertanyaan"
                  className={cn(inputClass, "font-bold")}
                />
                <textarea
                  aria-label={`Jawaban ${i + 1}`}
                  value={it.answer}
                  onChange={(e) => update(i, { answer: e.target.value })}
                  placeholder="Tuliskan jawaban yang jelas dan lengkap"
                  rows={3}
                  className={cn(inputClass, "resize-y text-sm")}
                />
                {errors[i] && <p className="text-xs font-semibold text-ondel">{errors[i]}</p>}
              </div>
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  className="rounded-lg p-1.5 text-tinta/60 hover:bg-white hover:text-malam disabled:opacity-30"
                  aria-label={`Naikkan pertanyaan ${i + 1}`}
                >
                  <ArrowUp className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={i === items.length - 1}
                  onClick={() => move(i, 1)}
                  className="rounded-lg p-1.5 text-tinta/60 hover:bg-white hover:text-malam disabled:opacity-30"
                  aria-label={`Turunkan pertanyaan ${i + 1}`}
                >
                  <ArrowDown className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setItems(items.filter((_, j) => j !== i))}
                  className="rounded-lg p-1.5 text-tinta/60 hover:bg-ondel/10 hover:text-ondel"
                  aria-label={`Hapus pertanyaan ${i + 1}`}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="px-5 pb-5">
        <button
          type="button"
          disabled={items.length >= 50}
          onClick={() => setItems([...items, { question: "", answer: "" }])}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-malam border border-dashed border-malam/25 transition hover:bg-krem/60"
        >
          <Plus className="size-4" aria-hidden="true" /> Tambah pertanyaan
        </button>
      </div>
      <Toast message={toast.message} />
    </section>
  );
}
