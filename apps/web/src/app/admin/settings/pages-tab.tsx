"use client";

import type { ContentPage } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, FilePlus2, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { buttonClass, ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { inputClass, Spinner } from "@/components/ui/form";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export function PagesTab() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const pages = useQuery(orpc.admin.content.pages.queryOptions());
  const [editing, setEditing] = useState<ContentPage | "new" | null>(null);
  const [removing, setRemoving] = useState<ContentPage | null>(null);
  const remove = useMutation(orpc.admin.content.deletePage.mutationOptions());
  const refresh = () => queryClient.invalidateQueries({ queryKey: orpc.admin.content.key() });

  return (
    <section className="rounded-2xl bg-white shadow-[0_2px_8px_rgba(11,31,69,0.06)] ring-1 ring-malam/[0.07]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-malam/[0.07] px-5 py-4">
        <div>
          <h2 className="font-extrabold text-malam">Halaman publik</h2>
          <p className="text-sm text-tinta/55">
            Tampil di footer situs dan halaman Bantuan, mis. Tentang Kami dan Kebijakan Privasi.
          </p>
        </div>
        <button type="button" className={buttonClass.primary} onClick={() => setEditing("new")}>
          <FilePlus2 className="size-4" aria-hidden="true" /> Halaman baru
        </button>
      </header>
      {!pages.data ? (
        pages.isError ? (
          <ErrorState error={pages.error} onRetry={() => pages.refetch()} compact />
        ) : (
          <ListSkeleton label="halaman" count={3} />
        )
      ) : (
        <ul className="divide-y divide-malam/[0.06]">
          {pages.data.map((p) => (
            <li key={p.slug} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="font-bold text-malam">{p.title}</span>
                  {!p.isPublished && (
                    <span className="rounded-full bg-malam/[0.07] px-2 py-0.5 text-[11px] font-bold text-tinta/60">
                      Draf
                    </span>
                  )}
                </span>
                <span className="block text-xs text-tinta/55">
                  <span className="font-mono">/halaman/{p.slug}</span> · diperbarui{" "}
                  {p.updatedAt.toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </span>
              <a
                href={`/halaman/${p.slug}`}
                target="_blank"
                rel="noopener"
                className="rounded-lg p-2 text-tinta/50 transition hover:bg-krem hover:text-malam"
                title="Lihat halaman"
                aria-label={`Lihat ${p.title}`}
              >
                <ExternalLink className="size-4" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => setEditing(p)}
                className="rounded-lg p-2 text-tinta/50 transition hover:bg-krem hover:text-malam"
                title="Ubah"
                aria-label={`Ubah ${p.title}`}
              >
                <Pencil className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setRemoving(p)}
                className="rounded-lg p-2 text-tinta/50 transition hover:bg-ondel/10 hover:text-ondel"
                title="Hapus"
                aria-label={`Hapus ${p.title}`}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <PageEditor
          page={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async (msg) => {
            await refresh();
            toast.show(msg);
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
          await remove.mutateAsync({ slug: removing.slug });
          await refresh();
          toast.show("Halaman dihapus.");
          setRemoving(null);
        }}
        title="Hapus halaman?"
        description={
          <>
            <b className="text-malam">{removing?.title}</b> akan hilang dari situs. Tautan ke
            halaman ini akan menampilkan halaman tidak ditemukan. Simpan sebagai draf bila hanya
            ingin menyembunyikannya.
          </>
        }
        confirmLabel="Hapus"
        danger
        pending={remove.isPending}
        error={remove.error ? apiErrorMessage(remove.error) : undefined}
      />
      <Toast message={toast.message} />
    </section>
  );
}

const PREVIEW_CSS = `body{margin:0;padding:20px;font:16px/1.75 system-ui,sans-serif;color:#2b2b3f}h2,h3,h4{color:#0b1736;line-height:1.3}a{color:#d62839}blockquote{border-left:3px solid #f5b82e;margin:0;padding-left:1em}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #e5e5ee;padding:6px 10px;text-align:left}`;

function PageEditor({
  page,
  onClose,
  onSaved,
}: {
  page: ContentPage | null;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const [title, setTitle] = useState(page?.title ?? "");
  const [slug, setSlug] = useState(page?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!page);
  const [body, setBody] = useState(page?.body ?? "<p></p>");
  const [published, setPublished] = useState(page?.isPublished ?? true);
  const [preview, setPreview] = useState(false);
  const save = useMutation(orpc.admin.content.savePage.mutationOptions());

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={page ? "Ubah halaman" : "Halaman baru"}
      description="Isi ditulis dalam HTML sederhana: p, h2, h3, ul, ol, li, strong, em, a, blockquote, dan tabel. Kode lain dibuang saat disimpan."
      footer={
        <>
          {save.error && (
            <p role="alert" className="mr-auto self-center text-sm font-semibold text-ondel">
              {apiErrorMessage(save.error)}
            </p>
          )}
          <button type="button" className={buttonClass.secondary} onClick={onClose}>
            Batal
          </button>
          <button
            type="button"
            className={buttonClass.primary}
            disabled={save.isPending}
            onClick={async () => {
              await save.mutateAsync({
                originalSlug: page?.slug,
                slug,
                title,
                body,
                isPublished: published,
              });
              await onSaved(
                published ? "Halaman disimpan dan terbit." : "Halaman disimpan sebagai draf.",
              );
              onClose();
            }}
          >
            {save.isPending && <Spinner className="size-4" />} Simpan
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-bold text-malam">Judul</span>
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            placeholder="Contoh: Kebijakan Privasi"
            className={cn(inputClass, "mt-1.5")}
          />
        </label>
        <label className="block">
          <span className="text-sm font-bold text-malam">Alamat</span>
          <span className="mt-1.5 flex items-center rounded-xl bg-krem/60 pl-3 text-sm text-tinta/55 ring-1 ring-malam/10">
            /halaman/
            <input
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              placeholder="kebijakan-privasi"
              className="min-w-0 flex-1 rounded-r-xl bg-white px-2 py-2.5 font-mono text-malam outline-none focus:ring-2 focus:ring-emas"
            />
          </span>
        </label>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <div className="inline-flex gap-1 rounded-xl bg-krem/70 p-1 text-sm font-bold">
          {[
            { on: false, label: "Tulis" },
            { on: true, label: "Pratinjau" },
          ].map((m) => (
            <button
              key={m.label}
              type="button"
              aria-pressed={preview === m.on}
              onClick={() => setPreview(m.on)}
              className={cn(
                "rounded-lg px-3 py-1",
                preview === m.on ? "bg-white text-malam shadow-sm" : "text-tinta/60",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-malam">
          <input
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
            className="size-4 accent-malam"
          />
          Terbitkan
        </label>
      </div>
      {preview ? (
        // A sandboxed frame: the draft cannot run scripts before the server cleans it.
        <iframe
          title="Pratinjau halaman"
          sandbox=""
          srcDoc={`<!doctype html><meta charset="utf-8"><style>${PREVIEW_CSS}</style>${body}`}
          className="mt-2 h-96 w-full rounded-xl bg-white ring-1 ring-malam/10"
        />
      ) : (
        <textarea
          aria-label="Isi halaman (HTML)"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          spellCheck={false}
          className={cn(inputClass, "mt-2 h-96 resize-y font-mono text-[13px] leading-relaxed")}
        />
      )}
    </Dialog>
  );
}
