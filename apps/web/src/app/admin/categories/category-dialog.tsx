"use client";

import type { CategoryRow } from "@fkdm/shared";
import { useMutation } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { type FormEvent, useState } from "react";
import { buttonClass, Dialog } from "@/components/ui/dialog";
import { Field, Input, Spinner, Textarea } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

const PRESETS = [
  "#257de0",
  "#f47230",
  "#00b894",
  "#8e44ad",
  "#d63031",
  "#fbb315",
  "#16a085",
  "#2d3436",
];

const errorText = (e: unknown) => {
  const err = e as { message?: string; data?: { issues?: { message: string }[] } };
  return err.data?.issues?.[0]?.message ?? err.message ?? "Gagal menyimpan. Coba lagi.";
};

/** Create a category (optionally under `parent`), or edit `category`. */
export function CategoryDialog({
  category,
  parent,
  all,
  onClose,
  onSaved,
}: {
  category: CategoryRow | null;
  parent: CategoryRow | null;
  all: CategoryRow[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const editing = !!category;
  const [form, setForm] = useState(() => ({
    code: category?.code ?? (parent ? `${parent.code}-` : ""),
    parentId: category?.parentId ?? parent?.id ?? null,
    name: category?.name ?? "",
    description: category?.description ?? "",
    color: category?.color ?? parent?.color ?? "",
    sortOrder: category?.sortOrder ?? (parent ? parent.children + 1 : 0),
    isActive: category?.isActive ?? true,
  }));
  const [error, setError] = useState<string>();
  const create = useMutation(orpc.admin.categories.create.mutationOptions());
  const update = useMutation(orpc.admin.categories.update.mutationOptions());
  const pending = create.isPending || update.isPending;
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  // A category can sit under a root or a field (max 3 levels), never under itself or its own descendants.
  const parents = all.filter(
    (c) =>
      c.level < 3 &&
      (!category || !c.path.includes(category.code)) &&
      (!category?.children || c.level < 2),
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    try {
      if (category) {
        await update.mutateAsync({ ...form, id: category.id });
        onSaved(`Kategori ${form.name} disimpan.`);
      } else {
        await create.mutateAsync(form);
        onSaved(`Kategori ${form.name} dibuat.`);
      }
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={editing ? "Ubah kategori" : parent ? `Tambah sub-kategori` : "Tambah kategori"}
      description={
        editing ? category.path.join(" › ") : parent ? `Di bawah ${parent.name}` : undefined
      }
      size="lg"
      footer={
        <>
          <button type="button" className={buttonClass.secondary} onClick={onClose}>
            Batal
          </button>
          <button
            type="submit"
            form="category-form"
            className={buttonClass.primary}
            disabled={pending}
          >
            {pending && <Spinner className="size-4" />}{" "}
            {editing ? "Simpan perubahan" : "Buat kategori"}
          </button>
        </>
      }
    >
      <form id="category-form" onSubmit={submit} className="space-y-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Induk" htmlFor="c-parent" hint="Kosongkan untuk jenis laporan utama.">
            <Select
              id="c-parent"
              value={form.parentId ?? ""}
              onChange={(e) => set("parentId", e.target.value || null)}
            >
              <option value="">— Tanpa induk (jenis utama) —</option>
              {parents.map((c) => (
                <option key={c.id} value={c.id}>
                  {`${" ".repeat(c.level - 1)}${c.name} (${c.code})`}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Kode"
            htmlFor="c-code"
            hint="Huruf besar, angka, dan tanda hubung. Mis. IA-SOS-05"
          >
            <Input
              id="c-code"
              value={form.code}
              onChange={(e) => set("code", e.target.value.toUpperCase())}
              className="font-mono uppercase"
              autoFocus
            />
          </Field>
        </div>
        <Field label="Nama" htmlFor="c-name">
          <Input id="c-name" value={form.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Deskripsi" htmlFor="c-desc" optional>
          <Textarea
            id="c-desc"
            rows={3}
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="Contoh kejadian yang termasuk kategori ini"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-malam">Warna</legend>
            <div className="flex flex-wrap items-center gap-2">
              {PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => set("color", c)}
                  aria-label={`Warna ${c}`}
                  aria-pressed={form.color.toLowerCase() === c}
                  className="flex size-8 items-center justify-center rounded-full ring-2 ring-white ring-offset-1 ring-offset-malam/10 transition hover:scale-110"
                  style={{ background: c }}
                >
                  {form.color.toLowerCase() === c && (
                    <Check className="size-4 text-white" aria-hidden="true" />
                  )}
                </button>
              ))}
              <Input
                aria-label="Kode warna"
                value={form.color}
                onChange={(e) => set("color", e.target.value)}
                placeholder="#RRGGBB"
                className="w-28 font-mono text-sm"
              />
              {form.color && (
                <button
                  type="button"
                  onClick={() => set("color", "")}
                  className="text-xs font-semibold text-tinta/55 hover:text-ondel"
                >
                  Tanpa warna
                </button>
              )}
            </div>
          </fieldset>
          <Field label="Urutan" htmlFor="c-order">
            <Input
              id="c-order"
              type="number"
              min={0}
              max={999}
              value={form.sortOrder}
              onChange={(e) => set("sortOrder", Number(e.target.value) || 0)}
              className="w-24"
            />
          </Field>
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-krem/60 px-4 py-3">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => set("isActive", e.target.checked)}
            className="size-4 accent-malam"
          />
          <span className="text-sm">
            <b className="text-malam">Aktif</b>
            <span className={cn("block text-xs text-tinta/55")}>
              Kategori nonaktif tidak muncul di formulir laporan relawan, tetapi laporan lama tetap
              memakainya.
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
