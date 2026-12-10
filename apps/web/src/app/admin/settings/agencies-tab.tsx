"use client";

import type { Agency, CategoryRow } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Info, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useMemo, useState } from "react";
import { RegionMenu } from "@/components/admin/region-selects";
import { ListSkeleton } from "@/components/skeletons";
import { buttonClass, ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Field, Input, Spinner, Textarea } from "@/components/ui/form";
import { apiErrorMessage, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Agencies (instansi) and the report categories each one handles. Their weekly briefs are read on
 * Analitik › Brief Instansi; nothing is ever sent to an agency from the app.
 */
export function AgenciesTab() {
  const queryClient = useQueryClient();
  const list = useQuery(orpc.admin.agencies.list.queryOptions());
  const categories = useQuery(orpc.admin.categories.list.queryOptions());
  const [editing, setEditing] = useState<Agency | "new" | null>(null);
  const [removing, setRemoving] = useState<Agency | null>(null);
  const [notice, setNotice] = useState<string>();
  const remove = useMutation(orpc.admin.agencies.remove.mutationOptions());
  const names = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c.name])),
    [categories.data],
  );
  const refresh = () => queryClient.invalidateQueries({ queryKey: orpc.admin.agencies.key() });

  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  if (!list.data || !categories.data) return <ListSkeleton label="instansi" count={4} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="flex max-w-3xl items-start gap-2 rounded-xl bg-[#eaf1ff] px-4 py-3 text-sm text-[#1d4fd7]">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Setiap Senin sistem menulis brief per instansi dari laporan kategori yang dipetakan, di
            wilayah kerjanya. Brief hanya dibaca dan dicetak di{" "}
            <Link href="/admin/analysis/instansi" className="font-bold underline">
              Analitik › Brief Instansi
            </Link>
            , tidak dikirim otomatis ke instansi.
          </span>
        </p>
        <button type="button" onClick={() => setEditing("new")} className={buttonClass.primary}>
          <Plus className="size-4" aria-hidden="true" /> Tambah instansi
        </button>
      </div>

      {notice && (
        <p role="status" className="rounded-xl bg-[#2fc28a]/12 px-4 py-2.5 text-sm text-[#0e8a5f]">
          {notice}
        </p>
      )}

      {!list.data.length ? (
        <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-2xl bg-white px-6 text-center ring-1 ring-malam/[0.07]">
          <Building2 className="size-9 text-tinta/70" aria-hidden="true" />
          <p className="font-bold text-malam">Belum ada instansi</p>
          <p className="max-w-md text-sm text-tinta/65">
            Tambahkan instansi, misalnya Dinas Sumber Daya Air untuk genangan dan banjir, lalu pilih
            kategori laporan yang menjadi urusannya.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {list.data.map((a) => (
            <li
              key={a.id}
              className={cn(
                "rounded-2xl bg-white p-4 shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]",
                !a.isActive && "opacity-60",
              )}
            >
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-malam text-emas">
                  <Building2 className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold text-malam">
                    {a.name}
                    {!a.isActive && (
                      <span className="ml-2 rounded-full bg-malam/[0.06] px-2 py-0.5 text-xs font-bold text-tinta/70">
                        Nonaktif
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-tinta/65">{a.regionName}</p>
                  {a.duties && <p className="mt-1.5 text-sm text-tinta/80">{a.duties}</p>}
                  <p className="mt-2 flex flex-wrap gap-1.5">
                    {a.categoryIds.map((id) => (
                      <span
                        key={id}
                        className="rounded-full bg-krem px-2.5 py-0.5 text-xs font-semibold text-malam"
                      >
                        {names.get(id) ?? "Kategori terhapus"}
                      </span>
                    ))}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => setEditing(a)}
                    aria-label={`Ubah ${a.name}`}
                    className="grid size-9 place-items-center rounded-lg text-tinta/70 hover:bg-malam/5 hover:text-malam"
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemoving(a)}
                    aria-label={`Hapus ${a.name}`}
                    className="grid size-9 place-items-center rounded-lg text-tinta/70 hover:bg-ondel/10 hover:text-ondel"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <AgencyDialog
          agency={editing === "new" ? null : editing}
          categories={categories.data}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            setNotice(message);
            refresh();
          }}
        />
      )}
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try {
            await remove.mutateAsync({ id: removing.id });
          } catch {
            return; // Shown in the dialog.
          }
          setNotice(`Instansi ${removing.name} dihapus.`);
          setRemoving(null);
          refresh();
        }}
        title="Hapus instansi?"
        description={
          <>
            <b>{removing?.name}</b> dan semua brief mingguannya akan dihapus. Untuk menyimpan
            riwayat brief, nonaktifkan saja.
          </>
        }
        confirmLabel="Hapus"
        danger
        pending={remove.isPending}
        error={remove.error ? apiErrorMessage(remove.error) : undefined}
      />
    </div>
  );
}

function AgencyDialog({
  agency,
  categories,
  onClose,
  onSaved,
}: {
  agency: Agency | null;
  categories: CategoryRow[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState(() => ({
    name: agency?.name ?? "",
    regionCode: agency?.regionCode ?? "",
    duties: agency?.duties ?? "",
    isActive: agency?.isActive ?? true,
    categoryIds: new Set(agency?.categoryIds ?? []),
  }));
  const [error, setError] = useState<string>();
  const save = useMutation(orpc.admin.agencies.save.mutationOptions());

  // Active categories as a tree; a checked category already covers everything below it.
  const tree = categories.filter((c) => c.isActive || form.categoryIds.has(c.id));
  const byId = new Map(categories.map((c) => [c.id, c]));
  const coveredByParent = (c: CategoryRow) => {
    for (let p = c.parentId ? byId.get(c.parentId) : undefined; p; ) {
      if (form.categoryIds.has(p.id)) return true;
      p = p.parentId ? byId.get(p.parentId) : undefined;
    }
    return false;
  };
  const toggle = (id: string) =>
    setForm((f) => {
      const next = new Set(f.categoryIds);
      if (!next.delete(id)) next.add(id);
      return { ...f, categoryIds: next };
    });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    try {
      await save.mutateAsync({
        id: agency?.id,
        name: form.name,
        regionCode: form.regionCode || null,
        duties: form.duties || null,
        isActive: form.isActive,
        // A category under a checked one adds nothing.
        categoryIds: [...form.categoryIds].filter((id) => {
          const c = byId.get(id);
          return c && !coveredByParent(c);
        }),
      });
      onSaved(`Instansi ${form.name} disimpan.`);
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={agency ? "Ubah instansi" : "Tambah instansi"}
      size="lg"
      footer={
        <>
          <button type="button" className={buttonClass.secondary} onClick={onClose}>
            Batal
          </button>
          <button
            type="submit"
            form="agency-form"
            className={buttonClass.primary}
            disabled={save.isPending}
          >
            {save.isPending && <Spinner className="size-4" />} Simpan
          </button>
        </>
      }
    >
      <form id="agency-form" onSubmit={submit} className="space-y-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama instansi" htmlFor="ag-name">
            <Input
              id="ag-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Contoh: Dinas Sumber Daya Air"
              autoFocus
            />
          </Field>
          <Field label="Wilayah kerja" htmlFor="ag-region" hint="Kosongkan untuk seluruh Jakarta.">
            <RegionMenu
              full
              value={form.regionCode}
              onChange={(code) => setForm((f) => ({ ...f, regionCode: code }))}
            />
          </Field>
        </div>
        <Field
          label="Tugas"
          htmlFor="ag-duties"
          optional
          hint="Satu kalimat, dipakai AI sebagai konteks saran."
        >
          <Textarea
            id="ag-duties"
            rows={2}
            value={form.duties}
            onChange={(e) => setForm((f) => ({ ...f, duties: e.target.value }))}
            placeholder="Contoh: Saluran air, genangan, banjir, dan tanggul"
          />
        </Field>

        <fieldset>
          <legend className="mb-1 text-sm font-bold text-malam">Kategori laporan</legend>
          <p className="mb-2 text-xs text-tinta/65">
            Memilih bidang berarti semua kategori di bawahnya ikut.
          </p>
          <div className="max-h-72 space-y-0.5 overflow-y-auto rounded-2xl bg-krem/50 p-2 ring-1 ring-malam/[0.06]">
            {tree.map((c) => {
              const covered = coveredByParent(c);
              return (
                <label
                  key={c.id}
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-lg py-1.5 pr-2 text-sm hover:bg-white",
                    c.level === 1 && "mt-1 font-extrabold text-malam",
                    c.level === 2 && "pl-5 font-semibold text-malam",
                    c.level === 3 && "pl-10 text-tinta/85",
                    c.level === 1 && "pl-1",
                    covered && "cursor-default opacity-60",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={covered || form.categoryIds.has(c.id)}
                    disabled={covered}
                    onChange={() => toggle(c.id)}
                    className="size-4 accent-malam"
                  />
                  {c.name}
                </label>
              );
            })}
          </div>
        </fieldset>

        <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-krem/60 px-4 py-3">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
            className="size-4 accent-malam"
          />
          <span className="text-sm">
            <b className="text-malam">Aktif</b>
            <span className="block text-xs text-tinta/65">
              Instansi nonaktif tidak mendapat brief sendiri, tetapi tetap bisa disarankan sebagai
              pelaksana di analisis mingguan.
            </span>
          </span>
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-ondel/[0.07] px-4 py-3 text-sm font-semibold text-ondel-2"
          >
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
