"use client";

import { BIODATA_FIELDS, biodataInput, nikInfo, tidyName } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, CircleCheck, IdCard } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { FormSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Field, Input, Spinner } from "@/components/ui/form";
import { GoogleButton } from "@/components/ui/google-button";
import { apiErrorMessage, orpc } from "@/lib/api";
import { GOOGLE_ENABLED, linkGoogle } from "@/lib/auth";
import { shortRegion } from "@/lib/format";

type Form = {
  name: string;
  email: string;
  phone: string;
  nik: string;
  birthplace: string;
};
const EMPTY: Form = {
  name: "",
  email: "",
  phone: "",
  nik: "",
  birthplace: "",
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
  // Birth date and sex are read from the NIK as it is typed (the API does the same).
  const nik = nikInfo(form.nik);

  useEffect(() => {
    if (!b) return;
    setForm({
      name: b.name,
      email: b.email,
      phone: b.phone.replace(/^\+62/, "0"),
      nik: b.nik,
      birthplace: b.birthplace,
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
        if (!(key in EMPTY)) continue;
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
            <Field
              label={BIODATA_FIELDS.nik}
              htmlFor="bd-nik"
              error={errors.nik}
              hint={
                nik ? (
                  <NikIssuedIn district={nik.district} province={nik.provinceName} />
                ) : undefined
              }
            >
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
            {b.emailSource === "google" ? (
              <GoogleEmail email={b.email} verified={b.emailVerified} />
            ) : (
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
            )}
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
            <FromNik
              id="bd-date"
              label={BIODATA_FIELDS.birthdate}
              value={
                nik
                  ? new Date(`${nik.birthdate}T00:00:00`).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                  : ""
              }
            />
            <FromNik
              id="bd-gender"
              label={BIODATA_FIELDS.gender}
              value={nik ? (nik.gender === "female" ? "Perempuan" : "Laki-laki") : ""}
            />
          </div>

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

/** Read-only field filled from the NIK. */
function FromNik({ id, label, value }: { id: string; label: string; value: string }) {
  return (
    <Field label={label} htmlFor={id} hint="Terisi otomatis dari NIK.">
      <Input
        id={id}
        value={value}
        readOnly
        tabIndex={-1}
        placeholder="Isi NIK terlebih dahulu"
        className="cursor-default bg-krem/60 text-malam"
      />
    </Field>
  );
}

/** Where a NIK was issued: kecamatan and city for Jakarta, otherwise the province. */
function NikIssuedIn({ district, province }: { district: string; province: string }) {
  const jakarta = district.startsWith("31.");
  const cities = useQuery({
    ...orpc.regions.children.queryOptions({ input: { parentCode: "31" } }),
    enabled: jakarta,
    staleTime: Infinity,
  });
  const districts = useQuery({
    ...orpc.regions.children.queryOptions({ input: { parentCode: district.slice(0, 5) } }),
    enabled: jakarta,
    staleTime: Infinity,
  });
  const city = cities.data?.find((r) => r.code === district.slice(0, 5));
  const kec = districts.data?.find((r) => r.code === district);
  const place = city
    ? `${kec ? `Kec. ${shortRegion(kec.name)}, ` : ""}${shortRegion(city.name)}`
    : province;
  return <>NIK terdaftar di {place}.</>;
}

/**
 * Email verified through Google: the address of the linked Google account, read-only. Linking
 * (or switching) opens Google's sign-in in a popup.
 */
function GoogleEmail({ email, verified }: { email: string; verified: boolean }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function link() {
    setBusy(true);
    setError("");
    const message = await linkGoogle();
    setBusy(false);
    if (message) return setError(message);
    await Promise.all([
      qc.invalidateQueries({ queryKey: orpc.profile.key() }),
      qc.invalidateQueries({ queryKey: orpc.me.key() }),
    ]);
  }

  return (
    <div className="sm:col-span-2">
      <p className="text-sm font-bold text-malam dark:text-white">{BIODATA_FIELDS.email}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-krem/60 px-4 py-3 ring-1 ring-malam/10">
        <span className="min-w-0 flex-1 truncate text-malam">
          {email || <span className="text-tinta/50">Belum terhubung</span>}
        </span>
        {verified && (
          <span className="inline-flex items-center gap-1 rounded-full bg-kelapa/15 px-2.5 py-1 text-xs font-bold text-[#1d6b4c]">
            <BadgeCheck className="size-3.5" aria-hidden="true" /> Terverifikasi Google
          </span>
        )}
      </div>
      <GoogleButton onClick={link} disabled={busy || !GOOGLE_ENABLED} className="mt-2 sm:w-auto">
        {busy ? "Menunggu Google…" : verified ? "Ganti akun Google" : "Hubungkan dengan Google"}
      </GoogleButton>
      <p className="mt-1.5 text-xs text-tinta/55">
        {GOOGLE_ENABLED
          ? "Email diambil dari akun Google Anda dan otomatis terverifikasi. Setelah terhubung, Anda juga bisa masuk dengan Google."
          : "Verifikasi Google belum diaktifkan di server ini."}
      </p>
      {error && (
        <p role="alert" className="mt-1.5 text-sm font-medium text-ondel">
          {error}
        </p>
      )}
    </div>
  );
}
