"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bug, CircleAlert, CircleCheck, Save, Send, ShieldCheck } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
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

const b = (t: string) => <b className="text-malam">{t}</b>;

function Result({ result }: { result: { ok: boolean; message: string } | null }) {
  if (!result) return null;
  return (
    <p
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
  );
}

function Status({ source, on, off }: { source: string; on: string; off: string }) {
  const live = source !== "none";
  return (
    <p
      className={cn(
        "mb-4 rounded-xl px-3 py-2 text-sm",
        live ? "bg-kelapa/10 text-[#1d6b4c]" : "bg-emas/15 text-malam",
      )}
    >
      {live ? (source === "env" ? `${on} (dari pengaturan server).` : `${on}.`) : off}
    </p>
  );
}

function Guide({ title, children }: { title: string; children: ReactNode[] }) {
  return (
    <details className="group mt-5 rounded-xl ring-1 ring-malam/[0.08]">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-bold text-malam">
        {title}
      </summary>
      <div className="px-4 pb-4">
        <Steps>{children}</Steps>
      </div>
    </details>
  );
}

function TurnstileCard() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const stored = useQuery(orpc.admin.settings.turnstile.queryOptions());
  const save = useMutation(orpc.admin.settings.saveTurnstile.mutationOptions());
  const test = useMutation(orpc.admin.settings.testTurnstile.mutationOptions());
  const [form, setForm] = useState<{ enabled: boolean; siteKey: string; secret: string } | null>(
    null,
  );
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  useEffect(() => {
    if (stored.data && !form)
      setForm({ enabled: stored.data.enabled, siteKey: stored.data.siteKey, secret: "" });
  }, [stored.data, form]);

  const s = stored.data;
  if (stored.isError) return <ErrorState error={stored.error} onRetry={() => stored.refetch()} />;
  if (!s || !form) return <ListSkeleton label="pengaturan Turnstile" count={2} />;
  const dirty = form.enabled !== s.enabled || form.siteKey.trim() !== s.siteKey || !!form.secret;

  async function persist() {
    if (!form) return;
    setResult(null);
    try {
      const saved = await save.mutateAsync({
        enabled: form.enabled,
        siteKey: form.siteKey.trim(),
        secretKey: form.secret.trim() || undefined,
      });
      queryClient.setQueryData(orpc.admin.settings.turnstile.queryKey(), saved);
      queryClient.invalidateQueries({ queryKey: orpc.signInOptions.queryKey() });
      setForm({ enabled: saved.enabled, siteKey: saved.siteKey, secret: "" });
      toast.show("Pengaturan Turnstile disimpan.");
    } catch (e) {
      toast.show(apiErrorMessage(e));
    }
  }

  return (
    <Card
      icon={ShieldCheck}
      title="Cloudflare Turnstile"
      subtitle="Penangkal bot di halaman login dan lupa kata sandi"
    >
      <Status
        source={s.source}
        on="Turnstile aktif di login dan lupa kata sandi"
        off="Turnstile belum aktif: login tidak memeriksa bot (pembatas percobaan tetap ada)."
      />
      <Switch
        checked={form.enabled}
        onChange={(enabled) => setForm({ ...form, enabled })}
        label="Aktifkan Turnstile"
        hint="Pengunjung melihat kotak verifikasi kecil; biasanya lolos sendiri tanpa teka-teki."
      />
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Site key" htmlFor="ts-site" hint="Kunci publik, tampil di halaman login.">
          <input
            id="ts-site"
            value={form.siteKey}
            onChange={(e) => setForm({ ...form, siteKey: e.target.value })}
            placeholder="0x4AAAAAAA…"
            autoComplete="off"
            spellCheck={false}
            className={cn(inputClass, "font-mono text-sm")}
          />
        </Field>
        <Field
          label="Secret key"
          htmlFor="ts-secret"
          hint={
            s.hasSecret
              ? "Tersimpan terenkripsi. Kosongkan untuk tetap memakai yang lama."
              : "Disimpan terenkripsi dan tidak ditampilkan lagi."
          }
        >
          <input
            id="ts-secret"
            type="password"
            value={form.secret}
            onChange={(e) => setForm({ ...form, secret: e.target.value })}
            placeholder={s.hasSecret ? "••••••••" : "0x4AAAAAAA…"}
            autoComplete="new-password"
            className={cn(inputClass, "font-mono text-sm")}
          />
        </Field>
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={dirty || test.isPending || s.source === "none"}
          onClick={async () => {
            setResult(null);
            setResult(
              await test.mutateAsync({}).catch((e) => ({ ok: false, message: apiErrorMessage(e) })),
            );
          }}
          className={buttonClass.secondary}
        >
          {test.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          Uji ke Cloudflare
        </button>
        <button
          type="button"
          disabled={!dirty || save.isPending}
          onClick={persist}
          className={buttonClass.primary}
        >
          {save.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}
          Simpan
        </button>
      </div>
      <Result result={result} />
      <Guide title="Panduan: mendapatkan kunci Turnstile">
        {[
          <>
            Buka {b("dash.cloudflare.com")} (akun yang memegang fkdmjakarta.id), menu{" "}
            {b("Turnstile")}, lalu {b("Add widget")}.
          </>,
          <>
            Nama bebas, misalnya {b("FKDM v2")}. Hostname: <CopyText text="v2.fkdmjakarta.id" /> dan{" "}
            <CopyText text="localhost" /> untuk uji lokal.
          </>,
          <>
            Widget mode {b("Managed")}, lalu {b("Create")}. Salin {b("Site Key")} dan{" "}
            {b("Secret Key")} ke kolom di atas.
          </>,
          <>
            Nyalakan saklar, {b("Simpan")}, lalu {b("Uji ke Cloudflare")}. Coba halaman login di
            jendela samaran: kotak verifikasi muncul di atas tombol Masuk.
          </>,
        ]}
      </Guide>
      <Toast message={toast.message} />
    </Card>
  );
}

function SentryCard() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const stored = useQuery(orpc.admin.settings.sentry.queryOptions());
  const save = useMutation(orpc.admin.settings.saveSentry.mutationOptions());
  const test = useMutation(orpc.admin.settings.testSentry.mutationOptions());
  const [form, setForm] = useState<{ enabled: boolean; dsn: string; environment: string } | null>(
    null,
  );
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  useEffect(() => {
    if (stored.data && !form)
      setForm({
        enabled: stored.data.enabled,
        dsn: stored.data.dsn,
        environment: stored.data.environment,
      });
  }, [stored.data, form]);

  const s = stored.data;
  if (stored.isError) return <ErrorState error={stored.error} onRetry={() => stored.refetch()} />;
  if (!s || !form) return <ListSkeleton label="pengaturan Sentry" count={2} />;
  const dirty =
    form.enabled !== s.enabled ||
    form.dsn.trim() !== s.dsn ||
    form.environment.trim() !== s.environment;

  async function persist() {
    if (!form) return;
    setResult(null);
    try {
      const saved = await save.mutateAsync({
        enabled: form.enabled,
        dsn: form.dsn.trim(),
        environment: form.environment.trim(),
      });
      queryClient.setQueryData(orpc.admin.settings.sentry.queryKey(), saved);
      queryClient.invalidateQueries({ queryKey: orpc.signInOptions.queryKey() });
      setForm({ enabled: saved.enabled, dsn: saved.dsn, environment: saved.environment });
      toast.show("Pengaturan Sentry disimpan.");
    } catch (e) {
      toast.show(apiErrorMessage(e));
    }
  }

  return (
    <Card icon={Bug} title="Sentry" subtitle="Laporan galat dari web, API, dan worker">
      <Status
        source={s.source}
        on="Galat dilaporkan ke Sentry"
        off="Sentry belum aktif: galat hanya tercatat di log server."
      />
      <Switch
        checked={form.enabled}
        onChange={(enabled) => setForm({ ...form, enabled })}
        label="Aktifkan Sentry"
        hint="Hanya galat tak terduga yang dikirim, tanpa isi formulir, kata sandi, atau data pribadi."
      />
      <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <Field
          label="DSN"
          htmlFor="sentry-dsn"
          hint="Dari Sentry: Settings › Projects › Client Keys (DSN)."
        >
          <input
            id="sentry-dsn"
            value={form.dsn}
            onChange={(e) => setForm({ ...form, dsn: e.target.value })}
            placeholder="https://abc123@o123.ingest.sentry.io/456"
            autoComplete="off"
            spellCheck={false}
            className={cn(inputClass, "font-mono text-sm")}
          />
        </Field>
        <Field label="Lingkungan" htmlFor="sentry-env" hint="Pembeda di Sentry.">
          <input
            id="sentry-env"
            value={form.environment}
            onChange={(e) => setForm({ ...form, environment: e.target.value })}
            placeholder="production"
            className={inputClass}
          />
        </Field>
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={dirty || test.isPending || s.source === "none"}
          onClick={async () => {
            setResult(null);
            setResult(
              await test.mutateAsync({}).catch((e) => ({ ok: false, message: apiErrorMessage(e) })),
            );
          }}
          className={buttonClass.secondary}
        >
          {test.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          Kirim event uji
        </button>
        <button
          type="button"
          disabled={!dirty || save.isPending}
          onClick={persist}
          className={buttonClass.primary}
        >
          {save.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}
          Simpan
        </button>
      </div>
      <Result result={result} />
      <Guide title="Panduan: membuat proyek Sentry">
        {[
          <>Daftar di {b("sentry.io")} (paket gratis cukup: 5.000 galat per bulan).</>,
          <>
            {b("Create Project")}, platform {b("Next.js")}, nama misalnya {b("fkdm-v2")}.
          </>,
          <>
            Buka {b("Settings › Projects › fkdm-v2 › Client Keys (DSN)")}, salin DSN ke kolom di
            atas.
          </>,
          <>
            Nyalakan saklar, {b("Simpan")}, lalu {b("Kirim event uji")}. Dalam semenit event "Uji
            Sentry dari Pengaturan sistem FKDM" muncul di Issues. Web, API, dan worker langsung
            memakai DSN ini (worker dalam 5 menit).
          </>,
        ]}
      </Guide>
      <Toast message={toast.message} />
    </Card>
  );
}

/** Pengaturan sistem › Turnstile & Sentry. */
export function SecurityTab() {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <TurnstileCard />
      <SentryCard />
    </div>
  );
}
