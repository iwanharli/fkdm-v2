"use client";

import {
  BIODATA_FIELDS,
  biodataInput,
  birthplaceFromNik,
  isPlaceholderEmail,
  nikInfo,
  searchBirthplaces,
  tidyName,
} from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  CircleAlert,
  CircleCheck,
  IdCard,
  MailCheck,
  Send,
  ShieldCheck,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { FormSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Field, Input, Spinner } from "@/components/ui/form";
import { GoogleButton } from "@/components/ui/google-button";
import { apiErrorMessage, orpc } from "@/lib/api";
import { linkGoogle } from "@/lib/auth";
import { shortRegion } from "@/lib/format";
import { useGoogleEnabled } from "@/lib/use-google";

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
        // Container queries: three columns on a wide page, two inside the profile's half column.
        <form onSubmit={submit} className="@container space-y-3" noValidate>
          {b.missing.length > 0 && (
            <p className="rounded-xl bg-emas/15 px-4 py-3 text-sm text-malam">
              Belum lengkap: <b>{b.missing.join(", ")}</b>.
            </p>
          )}
          <div className="grid gap-x-4 gap-y-2 @2xl:grid-cols-2 @5xl:grid-cols-3">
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
            {b.emailSource === "google" ? (
              <GoogleEmail email={b.email} verified={b.emailVerified} />
            ) : b.email ? (
              // Replacing an email needs the confirm link (Alamat email card), not a plain save.
              <ReadOnlyField
                id="bd-email"
                label={BIODATA_FIELDS.email}
                value={b.email}
                hint="Ganti lewat kartu Alamat email, dengan tautan konfirmasi ke email baru."
              />
            ) : (
              <Field
                label={BIODATA_FIELDS.email}
                htmlFor="bd-email"
                error={errors.email}
                hint="Untuk pemulihan kata sandi dan pemberitahuan."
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
            <BirthplacePicker
              value={form.birthplace}
              onChange={(v) => set("birthplace", v)}
              suggestion={nik ? birthplaceFromNik(form.nik) : null}
              error={errors.birthplace}
            />
            <ReadOnlyField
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
            <ReadOnlyField
              id="bd-gender"
              label={BIODATA_FIELDS.gender}
              value={nik ? (nik.gender === "female" ? "Perempuan" : "Laki-laki") : ""}
            />
            <ReadOnlyField
              id="bd-region"
              label="Wilayah"
              value={
                b.regionName
                  ? b.regionName.split(" › ").map(shortRegion).join(" › ")
                  : "Belum diatur"
              }
              hint="Diatur oleh admin; hubungi petugas FKDM wilayah Anda bila perlu diubah."
              className="@5xl:col-span-2"
            />
          </div>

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
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-malam/[0.07] pt-3">
            <p className="inline-flex items-center gap-2 text-sm text-tinta/70">
              <ShieldCheck className="size-4 shrink-0 text-kelapa" aria-hidden="true" />
              NIK dan data kelahiran hanya dapat dilihat petugas yang berwenang.
            </p>
            <button type="submit" disabled={save.isPending} className={buttonClass.primary}>
              {save.isPending && <Spinner className="size-4" />} Simpan biodata
            </button>
          </div>
        </form>
      )}
    </Card>
  );
}

/** Read-only field: filled from the NIK, or set by an admin. */
function ReadOnlyField({
  id,
  label,
  value,
  hint = "Terisi otomatis dari NIK.",
  className,
}: {
  id: string;
  label: string;
  value: string;
  hint?: string;
  className?: string;
}) {
  return (
    <Field label={label} htmlFor={id} hint={hint} className={className}>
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

/**
 * Birthplace from the kabupaten/kota list (stored with its official name), searched as typed.
 * Where the NIK was issued is offered first: often, but not always, the birthplace.
 */
function BirthplacePicker({
  value,
  onChange,
  suggestion,
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  suggestion: string | null;
  error?: string;
}) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  useEffect(() => setQuery(value), [value]);
  // Empty field: offer the NIK's kabupaten/kota. Typing: matches only, the NIK's one marked.
  const typed = query.trim() !== "" && query !== value;
  const options = typed
    ? searchBirthplaces(query).map((m) =>
        m.name === suggestion ? { ...m, province: "Sesuai NIK" } : m,
      )
    : suggestion && !value
      ? [{ code: "nik", name: suggestion, province: "Sesuai NIK" }]
      : [];
  const pick = (name: string) => {
    onChange(name);
    setQuery(name);
    setOpen(false);
  };

  return (
    <Field label={BIODATA_FIELDS.birthplace} htmlFor="bd-place" error={error}>
      <div className="relative">
        <Input
          id="bd-place"
          role="combobox"
          aria-expanded={open && options.length > 0}
          aria-controls="bd-place-list"
          aria-autocomplete="list"
          autoComplete="off"
          placeholder="Ketik kota atau kabupaten"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
            if (value) onChange("");
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setActive((i) => Math.min(i + 1, options.length - 1));
            else if (e.key === "ArrowUp") setActive((i) => Math.max(i - 1, 0));
            else if (e.key === "Enter" && open && options[active]) {
              e.preventDefault();
              pick(options[active].name);
            } else return;
            e.preventDefault();
          }}
          aria-invalid={!!error || undefined}
        />
        {open && options.length > 0 && (
          // The input keeps focus (aria-activedescendant style); options are picked with the
          // arrow keys and Enter, or the mouse.
          <div
            id="bd-place-list"
            role="listbox"
            className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-xl bg-white py-1 shadow-[0_20px_50px_-15px_rgba(11,23,54,0.35)] ring-1 ring-malam/10"
          >
            {options.map((o, i) => (
              <div
                key={o.code + o.name}
                role="option"
                tabIndex={-1}
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(o.name);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2 text-sm ${i === active ? "bg-krem" : ""}`}
              >
                <span className="font-semibold text-malam">{o.name}</span>
                <span
                  className={`shrink-0 text-xs ${o.province === "Sesuai NIK" ? "rounded-full bg-emas/20 px-2 py-0.5 font-bold text-malam" : "text-tinta/70"}`}
                >
                  {o.province}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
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
  const googleEnabled = useGoogleEnabled();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const verify = useMutation(orpc.profile.verifyEmail.mutationOptions());
  const canMail = !!email && !verified && !isPlaceholderEmail(email);

  async function sendLink() {
    setError("");
    try {
      setSentTo((await verify.mutateAsync({})).newEmail);
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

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
    <div>
      <p className="text-sm font-bold text-malam dark:text-white">{BIODATA_FIELDS.email}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-krem/60 px-4 py-3 ring-1 ring-malam/10">
        <span className="min-w-0 flex-1 truncate text-malam">
          {email || <span className="text-tinta/70">Belum terhubung</span>}
        </span>
        {verified ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-kelapa/15 px-2.5 py-1 text-xs font-bold text-[#1d6b4c]">
            <BadgeCheck className="size-3.5" aria-hidden="true" /> Terverifikasi
          </span>
        ) : (
          email && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emas/20 px-2.5 py-1 text-xs font-bold text-[#7a5a00]">
              <CircleAlert className="size-3.5" aria-hidden="true" /> Belum terverifikasi
            </span>
          )
        )}
      </div>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {canMail && (
          <button
            type="button"
            onClick={sendLink}
            disabled={verify.isPending}
            className={`${buttonClass.secondary} bg-white py-3`}
          >
            {verify.isPending ? <Spinner /> : <Send className="size-4" aria-hidden="true" />}
            {sentTo ? "Kirim ulang tautan" : "Kirim tautan verifikasi"}
          </button>
        )}
        <GoogleButton onClick={link} disabled={busy || !googleEnabled} className="sm:w-auto">
          {busy ? "Menunggu Google…" : verified ? "Ganti akun Google" : "Hubungkan dengan Google"}
        </GoogleButton>
      </div>
      {sentTo && (
        <p
          role="status"
          className="mt-2 flex items-start gap-2 rounded-xl bg-kelapa/10 px-3 py-2 text-sm text-[#1d6b4c]"
        >
          <MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Tautan verifikasi dikirim ke <b>{sentTo}</b>. Buka email itu dan klik tautannya dalam 24
            jam. Tidak ada? Periksa folder spam.
          </span>
        </p>
      )}
      <p className="mt-1.5 text-xs text-tinta/65">
        {googleEnabled
          ? verified
            ? "Email terverifikasi. Anda bisa masuk dengan akun Google beremail sama."
            : "Verifikasi lewat tautan yang dikirim ke email, atau hubungkan dengan Google. Setelah terverifikasi Anda bisa masuk dengan Google."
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
