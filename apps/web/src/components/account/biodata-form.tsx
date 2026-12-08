"use client";

import { BIODATA_FIELDS, BIRTHDATE_MAX, BIRTHDATE_MIN, biodataInput, tidyName } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, IdCard } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { FormSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Field, Input, Spinner } from "@/components/ui/form";
import { apiErrorMessage, orpc } from "@/lib/api";
import { shortRegion } from "@/lib/format";
import { cn } from "@/lib/utils";

type Form = {
  name: string;
  email: string;
  phone: string;
  nik: string;
  birthplace: string;
  birthdate: string;
  gender: "" | "male" | "female";
};
const EMPTY: Form = {
  name: "",
  email: "",
  phone: "",
  nik: "",
  birthplace: "",
  birthdate: "",
  gender: "",
};

/** Pelapor biodata. Every field is required before a report can be filed. */
export function BiodataForm({ onSaved }: { onSaved?: () => void }) {
  const qc = useQueryClient();
  const data = useQuery(orpc.profile.biodata.queryOptions());
  const save = useMutation(orpc.profile.saveBiodata.mutationOptions());
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const b = data.data;

  useEffect(() => {
    if (!b) return;
    setForm({
      name: b.name,
      email: b.email,
      phone: b.phone.replace(/^\+62/, "0"),
      nik: b.nik,
      birthplace: b.birthplace,
      birthdate: b.birthdate,
      gender: b.gender ?? "",
    });
  }, [b]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setSaved(false);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    const parsed = biodataInput.safeParse(form);
    if (!parsed.success) {
      const next: Partial<Record<keyof Form, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Form;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    try {
      await save.mutateAsync(parsed.data);
      await Promise.all([
        qc.invalidateQueries({ queryKey: orpc.profile.key() }),
        qc.invalidateQueries({ queryKey: orpc.me.key() }),
      ]);
      setSaved(true);
      onSaved?.();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  return (
    <Card icon={IdCard} title="Biodata pelapor">
      {!b ? (
        data.isError ? (
          <ErrorState error={data.error} onRetry={() => data.refetch()} compact />
        ) : (
          <FormSkeleton label="biodata" fields={7} />
        )
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {b.missing.length > 0 && (
            <p className="rounded-xl bg-emas/15 px-4 py-3 text-sm text-malam">
              Belum lengkap: <b>{b.missing.join(", ")}</b>.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={BIODATA_FIELDS.name} htmlFor="bd-name" error={errors.name}>
              <Input
                id="bd-name"
                placeholder="Masukkan nama lengkap sesuai KTP"
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                onBlur={() => set("name", tidyName(form.name) ?? "")}
                maxLength={120}
                autoComplete="name"
                aria-invalid={!!errors.name || undefined}
              />
            </Field>
            <Field label={BIODATA_FIELDS.nik} htmlFor="bd-nik" error={errors.nik}>
              <Input
                id="bd-nik"
                placeholder="Masukkan 16 digit NIK"
                inputMode="numeric"
                value={form.nik}
                // No maxLength: a pasted "3174 0215 0690 0001" is longer than 16 before spaces go.
                onChange={(e) => set("nik", e.target.value.replace(/\D/g, "").slice(0, 16))}
                className="font-mono tracking-wider"
                aria-invalid={!!errors.nik || undefined}
              />
            </Field>
            <Field
              label={BIODATA_FIELDS.email}
              htmlFor="bd-email"
              error={errors.email}
              hint="Dipakai untuk pemulihan kata sandi dan pemberitahuan laporan."
            >
              <Input
                id="bd-email"
                type="email"
                placeholder="Contoh: nama@email.com"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                autoComplete="email"
                aria-invalid={!!errors.email || undefined}
              />
            </Field>
            <Field label={BIODATA_FIELDS.phone} htmlFor="bd-phone" error={errors.phone}>
              <Input
                id="bd-phone"
                type="tel"
                inputMode="tel"
                placeholder="Contoh: 0812 3456 7890"
                value={form.phone}
                maxLength={20}
                onChange={(e) => set("phone", e.target.value.replace(/[^\d +-]/g, ""))}
                autoComplete="tel"
                aria-invalid={!!errors.phone || undefined}
              />
            </Field>
            <Field label={BIODATA_FIELDS.birthplace} htmlFor="bd-place" error={errors.birthplace}>
              <Input
                id="bd-place"
                placeholder="Contoh: Jakarta"
                value={form.birthplace}
                onChange={(e) => set("birthplace", e.target.value)}
                onBlur={() => set("birthplace", tidyName(form.birthplace) ?? "")}
                maxLength={100}
                aria-invalid={!!errors.birthplace || undefined}
              />
            </Field>
            <Field
              label={BIODATA_FIELDS.birthdate}
              htmlFor="bd-date"
              error={errors.birthdate}
              hint="Usia minimal 17 tahun; harus sesuai dengan NIK."
            >
              <Input
                id="bd-date"
                type="date"
                value={form.birthdate}
                min={BIRTHDATE_MIN()}
                max={BIRTHDATE_MAX()}
                onChange={(e) => set("birthdate", e.target.value)}
                aria-invalid={!!errors.birthdate || undefined}
              />
            </Field>
          </div>

          <fieldset>
            <legend className="text-sm font-bold text-malam dark:text-white">
              {BIODATA_FIELDS.gender}
            </legend>
            <div className="mt-2 flex gap-2">
              {(
                [
                  ["male", "Laki-laki"],
                  ["female", "Perempuan"],
                ] as const
              ).map(([value, label]) => (
                <label
                  key={value}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ring-1 transition",
                    form.gender === value
                      ? "bg-malam text-white ring-malam"
                      : "bg-white text-malam ring-malam/15 hover:ring-malam/30",
                  )}
                >
                  <input
                    type="radio"
                    name="gender"
                    value={value}
                    checked={form.gender === value}
                    onChange={() => set("gender", value)}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
            {errors.gender && (
              <p role="alert" className="mt-1.5 text-sm font-medium text-ondel">
                {errors.gender}
              </p>
            )}
          </fieldset>

          <p className="rounded-xl bg-krem/50 p-4 text-sm text-tinta/70">
            Wilayah:{" "}
            <b className="text-malam">
              {b.regionName
                ? b.regionName.split(" › ").map(shortRegion).join(" › ")
                : "belum diatur"}
            </b>
            . Wilayah diatur oleh admin; hubungi koordinator Anda bila perlu diubah. NIK dan data
            kelahiran hanya dapat dilihat petugas yang berwenang.
          </p>

          {error && (
            <p role="alert" className="text-sm font-semibold text-ondel">
              {error}
            </p>
          )}
          {saved && (
            <p className="flex items-center gap-2 text-sm font-semibold text-[#1d6b4c]">
              <CircleCheck className="size-4" aria-hidden="true" /> Biodata tersimpan.
            </p>
          )}
          <button type="submit" disabled={save.isPending} className={buttonClass.primary}>
            {save.isPending && <Spinner className="size-4" />} Simpan biodata
          </button>
        </form>
      )}
    </Card>
  );
}
