"use client";

import { type Release, releaseInput } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { useStaff } from "@/components/admin/admin-shell";
import { PageHeader } from "@/components/admin/page-header";
import { ChangelogSkeleton } from "@/components/skeletons";
import { buttonClass, ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass, Spinner } from "@/components/ui/form";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

const day = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

/** What changed in each version, newest first. */
export function ChangelogView() {
  const me = useStaff();
  const canEdit = me.role === "superadmin";
  const toast = useToast();
  const queryClient = useQueryClient();
  const list = useQuery(orpc.admin.releases.list.queryOptions());
  const [editing, setEditing] = useState<Release | "new" | null>(null);
  const [removing, setRemoving] = useState<Release | null>(null);
  const remove = useMutation(orpc.admin.releases.delete.mutationOptions());
  const refresh = () => queryClient.invalidateQueries({ queryKey: orpc.admin.releases.key() });

  return (
    <>
      <PageHeader
        title="Catatan rilis"
        subtitle="Fitur baru dan perbaikan di setiap versi"
        actions={
          canEdit && (
            <button type="button" className={buttonClass.primary} onClick={() => setEditing("new")}>
              <Plus className="size-4" aria-hidden="true" /> Versi baru
            </button>
          )
        }
      />
      {!list.data ? (
        list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : (
          <ChangelogSkeleton />
        )
      ) : !list.data.length ? (
        <p className="rounded-2xl bg-white p-10 text-center text-tinta/70 ring-1 ring-malam/[0.07]">
          Belum ada catatan rilis.
        </p>
      ) : (
        <ol className="appear relative max-w-4xl space-y-6 before:absolute before:top-3 before:bottom-3 before:left-[7px] before:w-0.5 before:bg-malam/10">
          {list.data.map((r, i) => (
            <li key={r.id} className="relative pl-9">
              <span
                className={cn(
                  "absolute top-6 left-0 size-4 rounded-full ring-4 ring-[#f6f1e6]",
                  i === 0 ? "bg-emas" : "bg-malam/30",
                )}
                aria-hidden="true"
              />
              <article className="rounded-2xl bg-white p-6 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
                <header className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-malam px-2.5 py-1 font-mono text-sm font-bold text-emas">
                    {r.version.startsWith("v") ? r.version : `v${r.version}`}
                  </span>
                  {i === 0 && r.isStable && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emas/20 px-2 py-0.5 text-xs font-bold text-malam">
                      <Sparkles className="size-3.5" aria-hidden="true" /> Terbaru
                    </span>
                  )}
                  {!r.isStable && (
                    <span className="rounded-full bg-malam/[0.07] px-2 py-0.5 text-xs font-bold text-tinta/70">
                      Draf
                    </span>
                  )}
                  <span className="text-sm text-tinta/65">{day(r.releasedOn)}</span>
                  {canEdit && (
                    <span className="ml-auto flex gap-1">
                      <button
                        type="button"
                        onClick={() => setEditing(r)}
                        className="rounded-lg p-2 text-tinta/70 hover:bg-krem hover:text-malam"
                        aria-label={`Ubah versi ${r.version}`}
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRemoving(r)}
                        className="rounded-lg p-2 text-tinta/70 hover:bg-ondel/10 hover:text-ondel"
                        aria-label={`Hapus versi ${r.version}`}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </span>
                  )}
                </header>
                {r.title && <h2 className="mt-3 text-lg font-extrabold text-malam">{r.title}</h2>}
                {r.headline && (
                  <p className="mt-1 text-sm leading-relaxed text-tinta/70">{r.headline}</p>
                )}
                <ul className="mt-4 space-y-2.5">
                  {r.items.map((it) => (
                    <li key={it.text} className="flex gap-2.5">
                      <CircleCheck
                        className="mt-0.5 size-4 shrink-0 text-kelapa"
                        aria-hidden="true"
                      />
                      <span className="text-sm leading-relaxed">
                        <span className="font-semibold text-malam">{it.text}</span>
                        {it.subtext && <span className="block text-tinta/70">{it.subtext}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </article>
            </li>
          ))}
        </ol>
      )}
      {editing && (
        <ReleaseEditor
          release={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            await refresh();
            toast.show("Catatan rilis disimpan.");
          }}
        />
      )}
      <ConfirmDialog
        open={!!removing}
        onClose={() => {
          setRemoving(null);
          remove.reset();
        }}
        onConfirm={async () => {
          if (!removing) return;
          await remove.mutateAsync({ id: removing.id });
          await refresh();
          setRemoving(null);
          toast.show("Versi dihapus.");
        }}
        title="Hapus catatan rilis?"
        description={
          <>
            Catatan versi <b className="text-malam">{removing?.version}</b> akan dihapus permanen.
          </>
        }
        confirmLabel="Hapus"
        danger
        pending={remove.isPending}
        error={remove.error ? apiErrorMessage(remove.error) : undefined}
      />
      <Toast message={toast.message} />
    </>
  );
}

function ReleaseEditor({
  release,
  onClose,
  onSaved,
}: {
  release: Release | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    version: release?.version ?? "",
    title: release?.title ?? "",
    headline: release?.headline ?? "",
    releasedOn:
      release?.releasedOn ?? new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }),
    isStable: release?.isStable ?? true,
    items: release?.items.length
      ? release.items.map((it) => ({ text: it.text, subtext: it.subtext ?? "" }))
      : [{ text: "", subtext: "" }],
  });
  const save = useMutation(orpc.admin.releases.save.mutationOptions());
  const parsed = releaseInput.safeParse({ ...form, id: release?.id });
  const firstError = parsed.success ? null : parsed.error.issues[0]?.message;
  const setItem = (i: number, patch: Partial<{ text: string; subtext: string }>) =>
    setForm((f) => ({ ...f, items: f.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) }));

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={release ? `Ubah versi ${release.version}` : "Versi baru"}
      footer={
        <>
          {(save.error || firstError) && (
            <p role="alert" className="mr-auto self-center text-sm font-semibold text-ondel">
              {save.error ? apiErrorMessage(save.error) : firstError}
            </p>
          )}
          <button type="button" className={buttonClass.secondary} onClick={onClose}>
            Batal
          </button>
          <button
            type="button"
            className={buttonClass.primary}
            disabled={!parsed.success || save.isPending}
            onClick={async () => {
              if (!parsed.success) return;
              await save.mutateAsync(parsed.data);
              await onSaved();
              onClose();
            }}
          >
            {save.isPending && <Spinner className="size-4" />} Simpan
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-[140px_1fr_170px]">
        <label className="block">
          <span className="text-sm font-bold text-malam">Versi</span>
          <input
            value={form.version}
            onChange={(e) => setForm({ ...form, version: e.target.value })}
            placeholder="Contoh: 3.0.0"
            className={cn(inputClass, "mt-1.5 font-mono")}
          />
        </label>
        <label className="block">
          <span className="text-sm font-bold text-malam">Judul</span>
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Contoh: Peluncuran panel petugas baru"
            className={cn(inputClass, "mt-1.5")}
          />
        </label>
        <label className="block">
          <span className="text-sm font-bold text-malam">Tanggal rilis</span>
          <input
            type="date"
            value={form.releasedOn}
            onChange={(e) => setForm({ ...form, releasedOn: e.target.value })}
            className={cn(inputClass, "mt-1.5")}
          />
        </label>
      </div>
      <label className="mt-4 block">
        <span className="text-sm font-bold text-malam">Ringkasan</span>
        <textarea
          value={form.headline}
          onChange={(e) => setForm({ ...form, headline: e.target.value })}
          rows={2}
          placeholder="Ringkas perubahan utama dalam satu atau dua kalimat"
          className={cn(inputClass, "mt-1.5 resize-y")}
        />
      </label>
      <fieldset className="mt-4">
        <legend className="text-sm font-bold text-malam">Poin perubahan</legend>
        <ol className="mt-2 space-y-2">
          {form.items.map((it, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: rows are edited in place
            <li key={i} className="flex gap-2">
              <div className="grid min-w-0 flex-1 gap-1.5">
                <input
                  aria-label={`Poin ${i + 1}`}
                  value={it.text}
                  onChange={(e) => setItem(i, { text: e.target.value })}
                  placeholder="Uraikan perubahan"
                  className={cn(inputClass, "font-semibold")}
                />
                <input
                  aria-label={`Keterangan poin ${i + 1}`}
                  value={it.subtext}
                  onChange={(e) => setItem(i, { subtext: e.target.value })}
                  placeholder="Keterangan tambahan (opsional)"
                  className={cn(inputClass, "text-sm")}
                />
              </div>
              <button
                type="button"
                disabled={form.items.length === 1}
                onClick={() => setForm({ ...form, items: form.items.filter((_, j) => j !== i) })}
                className="self-start rounded-lg p-2.5 text-tinta/70 hover:bg-ondel/10 hover:text-ondel disabled:opacity-30"
                aria-label={`Hapus poin ${i + 1}`}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => setForm({ ...form, items: [...form.items, { text: "", subtext: "" }] })}
          className="mt-2 inline-flex items-center gap-2 rounded-xl border border-dashed border-malam/25 px-4 py-2 text-sm font-bold text-malam hover:bg-krem/60"
        >
          <Plus className="size-4" aria-hidden="true" /> Tambah poin
        </button>
      </fieldset>
      <label className="mt-5 inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-malam">
        <input
          type="checkbox"
          checked={form.isStable}
          onChange={(e) => setForm({ ...form, isStable: e.target.checked })}
          className="size-4 accent-malam"
        />
        Terbitkan untuk semua petugas
      </label>
    </Dialog>
  );
}
