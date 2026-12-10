"use client";

import type { GoogleSettingsView } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CircleAlert,
  CircleCheck,
  KeyRound,
  Link2,
  Save,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Field, inputClass, Spinner } from "@/components/ui/form";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Switch } from "./ai-tab";
import { CopyText, Steps } from "./mail-guide";

type Form = { enabled: boolean; clientId: string; clientSecret: string };
const toForm = (s: GoogleSettingsView): Form => ({
  enabled: s.enabled,
  clientId: s.clientId,
  clientSecret: "",
});

const b = (t: string) => <b className="text-malam">{t}</b>;

/** Sign in with Google: the OAuth client from Google Cloud, a check, and a step-by-step guide. */
export function GoogleTab() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const stored = useQuery(orpc.admin.settings.google.queryOptions());
  const save = useMutation(orpc.admin.settings.saveGoogle.mutationOptions());
  const test = useMutation(orpc.admin.settings.testGoogle.mutationOptions());
  const [form, setForm] = useState<Form | null>(null);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const resultRef = useRef<HTMLParagraphElement>(null);

  // The answer lands below the buttons, often past the fold: bring it into view.
  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [result]);

  useEffect(() => {
    if (stored.data && !form) setForm(toForm(stored.data));
  }, [stored.data, form]);

  const s = stored.data;
  if (!s || !form)
    return stored.isError ? (
      <ErrorState error={stored.error} onRetry={() => stored.refetch()} />
    ) : (
      <div className="rounded-2xl bg-white ring-1 ring-malam/[0.07]">
        <ListSkeleton label="pengaturan login Google" count={3} />
      </div>
    );

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });
  const dirty =
    form.enabled !== s.enabled || form.clientId.trim() !== s.clientId || !!form.clientSecret;

  async function persist(next: Form, clientSecret?: string) {
    setResult(null);
    try {
      const saved = await save.mutateAsync({
        enabled: next.enabled,
        clientId: next.clientId.trim(),
        clientSecret,
      });
      queryClient.setQueryData(orpc.admin.settings.google.queryKey(), saved);
      // The login page and biodata read this to show the Google button.
      queryClient.invalidateQueries({ queryKey: orpc.signInOptions.queryKey() });
      setForm(toForm(saved));
      toast.show("Pengaturan login Google disimpan.");
    } catch (e) {
      toast.show(apiErrorMessage(e));
    }
  }

  async function runTest() {
    setResult(null);
    try {
      setResult(await test.mutateAsync({}));
    } catch (e) {
      setResult({ ok: false, message: apiErrorMessage(e) });
    }
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <Card
          icon={Link2}
          title="Alamat untuk Google Cloud"
          subtitle="Tempel keduanya di OAuth client (langkah 4 panduan)"
        >
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="mb-1 font-semibold text-malam">Authorized JavaScript origins</dt>
              <dd>
                <CopyText text={s.origin} />
              </dd>
            </div>
            <div>
              <dt className="mb-1 font-semibold text-malam">Authorized redirect URIs</dt>
              <dd>
                <CopyText text={s.redirectUri} />
              </dd>
            </div>
          </dl>
        </Card>

        <Card
          icon={KeyRound}
          title="OAuth client"
          subtitle="Client ID dan Client Secret dari Google"
        >
          <Switch
            checked={form.enabled}
            onChange={(enabled) => set("enabled", enabled)}
            label="Aktifkan masuk dengan Google"
            hint="Bila dimatikan, memakai GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET dari pengaturan server (bila ada)."
          />
          <div className="mt-5 grid gap-4">
            <Field
              label="Client ID"
              htmlFor="google-client-id"
              hint="Berakhiran .apps.googleusercontent.com"
            >
              <input
                id="google-client-id"
                value={form.clientId}
                onChange={(e) => set("clientId", e.target.value)}
                placeholder="1234567890-abc123.apps.googleusercontent.com"
                autoComplete="off"
                spellCheck={false}
                className={cn(inputClass, "font-mono text-sm")}
              />
            </Field>
            <Field
              label="Client Secret"
              htmlFor="google-client-secret"
              hint={
                s.hasSecret
                  ? "Tersimpan terenkripsi. Kosongkan untuk tetap memakai yang lama."
                  : "Diawali GOCSPX-. Disimpan terenkripsi dan tidak pernah ditampilkan lagi."
              }
            >
              <input
                id="google-client-secret"
                type="password"
                value={form.clientSecret}
                onChange={(e) => set("clientSecret", e.target.value)}
                placeholder={s.hasSecret ? "••••••••" : "GOCSPX-…"}
                autoComplete="new-password"
                className={cn(inputClass, "font-mono text-sm")}
              />
            </Field>
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={dirty || test.isPending || s.source === "none"}
              onClick={runTest}
              className={buttonClass.secondary}
            >
              {test.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <ShieldCheck className="size-4" aria-hidden="true" />
              )}
              Uji ke Google
            </button>
            <button
              type="button"
              disabled={!dirty || save.isPending}
              onClick={() => persist(form, form.clientSecret.trim() || undefined)}
              className={buttonClass.primary}
            >
              {save.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              Simpan pengaturan
            </button>
          </div>
          {dirty && (
            <p className="mt-2 text-right text-xs text-tinta/60">Simpan dulu sebelum menguji.</p>
          )}
          {result && (
            <p
              ref={resultRef}
              role="status"
              className={cn(
                "mt-3 flex items-start gap-2 rounded-xl px-3 py-2 text-sm",
                result.ok ? "bg-kelapa/10 text-[#1d6b4c]" : "bg-ondel/[0.07] text-ondel-2",
              )}
            >
              {result.ok ? (
                <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              ) : (
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              )}
              <span className="break-words">{result.message}</span>
            </p>
          )}
        </Card>
      </div>

      <div className="space-y-4">
        <div
          className={cn(
            "flex items-start gap-3 rounded-2xl px-4 py-3.5 text-sm ring-1",
            s.source === "none"
              ? "bg-emas/15 text-malam ring-emas/40"
              : "bg-kelapa/10 text-[#1d6b4c] ring-kelapa/25",
          )}
        >
          <KeyRound className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            {s.source === "settings"
              ? "Masuk dengan Google aktif memakai pengaturan ini."
              : s.source === "env"
                ? "Masuk dengan Google aktif memakai GOOGLE_* dari pengaturan server."
                : "Masuk dengan Google belum aktif. Tombol Google tidak tampil di halaman login."}
          </span>
        </div>
        <GoogleGuide origin={s.origin} redirectUri={s.redirectUri} />
      </div>
      <Toast message={toast.message} />
    </div>
  );
}

function GoogleGuide({ origin, redirectUri }: { origin: string; redirectUri: string }) {
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-malam/[0.07]">
      <p className="flex items-center gap-2 font-bold text-malam">
        <BookOpen className="size-4" aria-hidden="true" /> Panduan pengaturan
      </p>
      <p className="mt-3 rounded-xl bg-kelapa/10 px-3 py-2 text-xs text-[#1d6b4c]">
        Google tidak pernah membuat akun baru. Hanya akun yang emailnya sudah terverifikasi yang
        bisa masuk dengan Google berakun email sama.
      </p>
      <div className="mt-4">
        <Steps>
          {[
            <>
              Buka {b("console.cloud.google.com")} dan pilih atau buat project (misalnya{" "}
              {b("FKDM Jakarta")}).
            </>,
            <>
              Menu {b("Google Auth Platform › Branding")}: isi nama aplikasi, email dukungan, logo,
              dan domain {b("fkdmjakarta.id")}. Pada {b("Audience")} pilih {b("External")}, lalu{" "}
              {b("Publish app")}.
            </>,
            <>
              Menu {b("Clients › Create client")}: jenis {b("Web application")}, nama bebas.
            </>,
            <>
              Isi {b("Authorized JavaScript origins")} dengan <CopyText text={origin} /> dan{" "}
              {b("Authorized redirect URIs")} dengan <CopyText text={redirectUri} />
            </>,
            <>
              Klik {b("Create")}, salin {b("Client ID")} dan {b("Client Secret")} ke form di kiri,
              nyalakan saklar, lalu {b("Simpan")}.
            </>,
            <>
              Klik {b("Uji ke Google")}. Bila diterima, buka halaman login di jendela samaran dan
              coba {b("Masuk dengan Google")}.
            </>,
          ]}
        </Steps>
      </div>
      <details className="group mt-5 rounded-xl ring-1 ring-malam/[0.08]">
        <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm font-bold text-malam">
          Masalah umum
        </summary>
        <ul className="space-y-3 px-3 pb-3 text-xs leading-5 text-tinta/80">
          <li>
            {b("redirect_uri_mismatch")}: alamat redirect di Google tidak sama persis dengan yang di
            atas (perhatikan https dan garis miring).
          </li>
          <li>
            {b("invalid_client")}: Client ID atau Secret salah salin. Secret yang di-reset di Google
            harus disimpan ulang di sini.
          </li>
          <li>
            {b("Access blocked / app not verified")}: aplikasi masih Testing. Klik Publish app di
            Audience.
          </li>
          <li>
            Pengguna ditolak padahal emailnya sama: email akunnya belum terverifikasi. Pengguna
            menghubungkan Google dari Biodata atau memakai tautan verifikasi email.
          </li>
        </ul>
      </details>
    </div>
  );
}
