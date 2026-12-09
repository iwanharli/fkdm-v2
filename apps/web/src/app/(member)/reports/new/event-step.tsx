"use client";

import { EyeOff, Siren, Sprout } from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";
import { Field, Input, Textarea } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { nowLocal, type ReportForm } from "./form-schema";

const URGENCY = [
  {
    value: "normal",
    label: "Biasa",
    text: "Perlu diketahui dan ditindaklanjuti sesuai prosedur.",
    Icon: Sprout,
  },
  {
    value: "high",
    label: "Mendesak",
    text: "Berpotensi segera membahayakan warga dan perlu ditangani secepatnya.",
    Icon: Siren,
  },
] as const;

export function EventStep() {
  const { register, control, setValue, formState } = useFormContext<ReportForm>();
  const description = useWatch({ control, name: "description" }) ?? "";
  const urgency = useWatch({ control, name: "urgency" });
  const sensitive = useWatch({ control, name: "sensitive" });
  const errors = formState.errors;

  return (
    <div className="space-y-6">
      <Field
        label="Judul laporan"
        htmlFor="title"
        hint="Singkat dan jelas, mis. “Tawuran pelajar di Jl. Galunggung”."
        error={errors.title?.message}
      >
        <Input
          id="title"
          placeholder="Contoh: Tawuran pelajar di Jl. Galunggung"
          maxLength={150}
          aria-invalid={!!errors.title || undefined}
          {...register("title")}
        />
      </Field>

      <Field
        label="Uraian kejadian"
        htmlFor="description"
        hint={
          <span className="flex justify-between gap-4">
            <span>Apa yang terjadi, siapa yang terlibat, dan bagaimana situasinya sekarang.</span>
            <span className="shrink-0 tabular-nums">{description.length}/5000</span>
          </span>
        }
        error={errors.description?.message}
      >
        <Textarea
          id="description"
          placeholder="Uraikan apa yang terjadi, siapa yang terlibat, dan kondisi terkini"
          rows={6}
          maxLength={5000}
          aria-invalid={!!errors.description || undefined}
          {...register("description")}
        />
      </Field>

      <Field label="Waktu kejadian" htmlFor="occurredAt" error={errors.occurredAt?.message}>
        <Input
          id="occurredAt"
          type="datetime-local"
          max={nowLocal()}
          aria-invalid={!!errors.occurredAt || undefined}
          className="sm:max-w-xs"
          {...register("occurredAt")}
        />
      </Field>

      <fieldset>
        <legend className="mb-3 text-sm font-bold text-malam">Tingkat urgensi</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {URGENCY.map(({ value, label, text, Icon }) => {
            const selected = urgency === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={selected}
                onClick={() => setValue("urgency", value, { shouldDirty: true })}
                className={cn(
                  "flex items-start gap-4 rounded-2xl border-2 bg-white p-4 text-left transition",
                  selected
                    ? value === "high"
                      ? "border-ondel shadow-[0_14px_30px_-18px_rgba(214,40,57,0.8)]"
                      : "border-kelapa shadow-[0_14px_30px_-18px_rgba(42,157,111,0.8)]"
                    : "border-transparent ring-1 ring-malam/10 hover:ring-malam/30",
                )}
              >
                <span
                  className={cn(
                    "flex size-11 shrink-0 items-center justify-center rounded-xl",
                    value === "high" ? "bg-ondel/10 text-ondel" : "bg-kelapa/10 text-kelapa",
                  )}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-extrabold text-malam">{label}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-tinta/70">{text}</span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* For reports that could put the reporter at risk if their name got around. */}
      <label
        className={cn(
          "flex cursor-pointer items-start gap-3 rounded-2xl border-2 bg-white p-4 transition",
          sensitive
            ? "border-[#6a35c9] shadow-[0_14px_30px_-18px_rgba(106,53,201,0.7)]"
            : "border-transparent ring-1 ring-malam/10 hover:ring-malam/30",
        )}
      >
        <input
          type="checkbox"
          className="mt-1 size-4 shrink-0 accent-[#6a35c9]"
          {...register("sensitive")}
        />
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#efe7ff] text-[#6a35c9]">
          <EyeOff className="size-5" aria-hidden="true" />
        </span>
        <span>
          <span className="block font-extrabold text-malam">Laporan sensitif</span>
          <span className="mt-1 block text-sm leading-relaxed text-tinta/70">
            Centang bila Anda khawatir identitas Anda diketahui, mis. laporan tentang konflik,
            radikalisme, atau orang di lingkungan Anda. Nama Anda hanya terlihat oleh admin FKDM
            provinsi, dan foto tidak mencantumkan kelurahan.
          </span>
        </span>
      </label>
    </div>
  );
}
