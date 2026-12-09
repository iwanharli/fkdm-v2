"use client";

import { ATTACHMENT_MAX_FILES, ATTACHMENT_TYPES } from "@fkdm/shared";
import { FileText, ImagePlus, ShieldCheck, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFormContext } from "react-hook-form";
import { Field, Textarea } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import type { ReportForm } from "./form-schema";

const sizeLabel = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function AttachmentsStep({
  files,
  onFilesChange,
  error,
}: {
  files: File[];
  onFilesChange: (files: File[]) => void;
  error?: string;
}) {
  const { register, formState } = useFormContext<ReportForm>();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const previews = useMemo(
    () =>
      files.map((f) => ({
        file: f,
        url: f.type.startsWith("image/") ? URL.createObjectURL(f) : null,
      })),
    [files],
  );
  useEffect(
    () => () => {
      for (const p of previews) if (p.url) URL.revokeObjectURL(p.url);
    },
    [previews],
  );

  function add(list: FileList | null) {
    if (!list) return;
    const known = new Set(files.map((f) => `${f.name}:${f.size}`));
    const fresh = [...list].filter((f) => !known.has(`${f.name}:${f.size}`));
    onFilesChange([...files, ...fresh]);
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-3 text-sm font-bold text-malam">
          Foto atau dokumen{" "}
          <span className="text-xs font-medium text-tinta/70">
            opsional, maks. {ATTACHMENT_MAX_FILES} file
          </span>
        </p>
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            add(e.dataTransfer.files);
          }}
          className={cn(
            "flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition",
            dragging ? "border-emas bg-emas/10" : "border-malam/20 bg-white hover:border-malam/40",
          )}
        >
          <span className="flex size-14 items-center justify-center rounded-2xl bg-malam text-emas">
            <ImagePlus className="size-7" aria-hidden="true" />
          </span>
          <span className="font-bold text-malam">Ambil foto atau pilih file</span>
          <span className="text-sm text-tinta/65">
            JPG, PNG, WebP, atau PDF · maks. 10 MB per file
          </span>
        </button>
        <input
          ref={input}
          type="file"
          multiple
          accept={ATTACHMENT_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-tinta/70">
          <ShieldCheck className="mt-px size-3.5 shrink-0 text-kelapa" aria-hidden="true" />
          Foto tidak wajib. Jangan memotret bila membahayakan Anda, dan sebisa mungkin hindari wajah
          orang yang tidak terlibat.
        </p>
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-ondel">
            {error}
          </p>
        )}

        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <AnimatePresence>
            {previews.map(({ file, url }) => (
              <motion.li
                key={`${file.name}:${file.size}`}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="group relative overflow-hidden rounded-xl bg-white ring-1 ring-malam/10"
              >
                {url ? (
                  // biome-ignore lint/performance/noImgElement: local blob preview, not an optimizable asset
                  <img src={url} alt={file.name} className="aspect-square w-full object-cover" />
                ) : (
                  <div className="flex aspect-square items-center justify-center bg-krem-2 text-malam/60">
                    <FileText className="size-10" aria-hidden="true" />
                  </div>
                )}
                <div className="px-2.5 py-2">
                  <p className="truncate text-xs font-semibold text-malam">{file.name}</p>
                  <p className="text-xs text-tinta/70">{sizeLabel(file.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onFilesChange(files.filter((f) => f !== file))}
                  className="absolute top-2 right-2 rounded-full bg-malam/80 p-1.5 text-white transition hover:bg-ondel"
                  aria-label={`Hapus ${file.name}`}
                >
                  <X className="size-3.5" />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>

      <Field
        label="Usulan penanganan"
        htmlFor="suggestedAction"
        optional
        hint="Menurut Anda, apa yang sebaiknya dilakukan?"
        error={formState.errors.suggestedAction?.message}
      >
        <Textarea
          id="suggestedAction"
          placeholder="Tuliskan usulan penanganan menurut Anda"
          rows={3}
          maxLength={1000}
          {...register("suggestedAction")}
        />
      </Field>
      <Field
        label="Pihak terkait"
        htmlFor="stakeholder"
        optional
        hint="Instansi atau pihak yang sebaiknya menangani, mis. Polsek, Satpol PP, kelurahan."
        error={formState.errors.stakeholder?.message}
      >
        <Textarea
          id="stakeholder"
          placeholder="Contoh: Polsek, Satpol PP, atau kelurahan"
          rows={2}
          maxLength={200}
          className="min-h-0"
          {...register("stakeholder")}
        />
      </Field>
    </div>
  );
}
