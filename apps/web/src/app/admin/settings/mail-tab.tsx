"use client";

import type { MailSecurity, MailSettingsView } from "@fkdm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, Mail, Save, Send, Server, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Field, inputClass, Spinner } from "@/components/ui/form";
import { Toast, useToast } from "@/components/ui/toast";
import { apiErrorMessage, orpc } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Switch } from "./ai-tab";
import { MailGuide } from "./mail-guide";

type Form = {
  enabled: boolean;
  host: string;
  port: string;
  security: MailSecurity;
  username: string;
  password: string;
  fromName: string;
  fromAddress: string;
};

const toForm = (s: MailSettingsView): Form => ({
  enabled: s.enabled,
  host: s.host,
  port: String(s.port),
  security: s.security,
  username: s.username,
  password: "",
  fromName: s.fromName,
  fromAddress: s.fromAddress,
});

/** One click fills the server fields; the username and password stay to be typed. */
const PRESETS: { label: string; host: string; port: number; security: MailSecurity }[] = [
  { label: "Gmail", host: "smtp.gmail.com", port: 587, security: "starttls" },
  { label: "Mailjet", host: "in-v3.mailjet.com", port: 587, security: "starttls" },
  { label: "Mailpit (uji lokal)", host: "127.0.0.1", port: 1025, security: "none" },
];

/** What the username and password fields mean for the server in use (read from its address). */
function credentialsFor(host: string) {
  const h = host.toLowerCase();
  if (h.includes("mailjet"))
    return {
      user: "API Key",
      userHint: "Mailjet › API › API Key Management.",
      userPlaceholder: "API Key dari Mailjet",
      pass: "Secret Key",
      passHint: "Pasangan API Key di halaman yang sama.",
      optional: false,
    };
  if (h.includes("gmail"))
    return {
      user: "Alamat Gmail",
      userHint: "Akun Gmail yang mengirim email.",
      userPlaceholder: "nama@gmail.com",
      pass: "App Password",
      passHint: "Sandi aplikasi 16 huruf dari Akun Google, bukan sandi login.",
      optional: false,
    };
  return {
    user: "Nama pengguna SMTP",
    userHint: "Dari penyedia email. Kosongkan bila server tidak meminta login.",
    userPlaceholder: "",
    pass: "Kata sandi SMTP",
    passHint: "Dari penyedia email.",
    optional: true,
  };
}

/** A free-mail sender sent through another provider fails that domain's DMARC: spam. */
function freeMailOutsideItsServer(from: string, host: string) {
  const domain = from.trim().toLowerCase().split("@")[1] ?? "";
  const free = [
    "gmail.com",
    "googlemail.com",
    "yahoo.com",
    "yahoo.co.id",
    "outlook.com",
    "hotmail.com",
  ];
  return free.includes(domain) && !(domain.includes("gmail") && host.includes("gmail"));
}

const SECURITY: { value: MailSecurity; label: string }[] = [
  { value: "starttls", label: "STARTTLS (port 587)" },
  { value: "ssl", label: "SSL/TLS (port 465)" },
  { value: "none", label: "Tanpa enkripsi (uji lokal)" },
];

/** Outgoing email: the SMTP server, the sender, and a test email. */
export function MailTab() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const stored = useQuery(orpc.admin.settings.mail.queryOptions());
  const save = useMutation(orpc.admin.settings.saveMail.mutationOptions());
  const test = useMutation(orpc.admin.settings.testMail.mutationOptions());
  const [form, setForm] = useState<Form | null>(null);
  const [testTo, setTestTo] = useState("");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (stored.data && !form) setForm(toForm(stored.data));
  }, [stored.data, form]);

  const s = stored.data;
  if (!s || !form)
    return stored.isError ? (
      <ErrorState error={stored.error} onRetry={() => stored.refetch()} />
    ) : (
      <div className="rounded-2xl bg-white ring-1 ring-malam/[0.07]">
        <ListSkeleton label="pengaturan email" count={3} />
      </div>
    );

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });
  const cred = credentialsFor(form.host);

  async function persist(next: Form, opts: { password?: string } = {}) {
    try {
      const saved = await save.mutateAsync({
        enabled: next.enabled,
        host: next.host.trim(),
        port: Number(next.port) || 587,
        security: next.security,
        username: next.username.trim(),
        password: opts.password,
        fromName: next.fromName.trim(),
        fromAddress: next.fromAddress.trim(),
      });
      queryClient.setQueryData(orpc.admin.settings.mail.queryKey(), saved);
      setForm(toForm(saved));
      toast.show("Pengaturan email disimpan.");
    } catch (e) {
      toast.show(apiErrorMessage(e));
    }
  }

  async function runTest() {
    setResult(null);
    try {
      setResult(await test.mutateAsync({ to: testTo.trim() }));
    } catch (e) {
      setResult({ ok: false, message: apiErrorMessage(e) });
    }
  }

  const inUse = s.enabled && s.host;
  const dirty =
    JSON.stringify({ ...form, password: "" }) !== JSON.stringify(toForm(s)) || !!form.password;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <Card icon={Server} title="Server SMTP" subtitle="Dipakai untuk semua email aplikasi">
          <Switch
            checked={form.enabled}
            onChange={(enabled) => set("enabled", enabled)}
            label="Pakai server SMTP di bawah"
            hint="Bila dimatikan, email memakai SMTP_URL dan MAIL_FROM dari pengaturan server."
          />

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-tinta/70">Isi cepat:</span>
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() =>
                  // Picking a server means using it: the switch turns on too.
                  setForm({
                    ...form,
                    enabled: true,
                    host: p.host,
                    port: String(p.port),
                    security: p.security,
                  })
                }
                className="rounded-full bg-krem/70 px-3 py-1.5 text-xs font-bold text-malam ring-1 ring-malam/10 hover:bg-krem"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
            <Field label="Alamat server" htmlFor="smtp-host">
              <input
                id="smtp-host"
                value={form.host}
                onChange={(e) => set("host", e.target.value)}
                placeholder="smtp.gmail.com"
                autoComplete="off"
                className={inputClass}
              />
            </Field>
            <Field label="Port" htmlFor="smtp-port">
              <input
                id="smtp-port"
                inputMode="numeric"
                value={form.port}
                onChange={(e) => set("port", e.target.value.replace(/\D/g, "").slice(0, 5))}
                className={cn(inputClass, "tabular-nums")}
              />
            </Field>
          </div>
          <Field label="Enkripsi" htmlFor="smtp-security" className="mt-4">
            <select
              id="smtp-security"
              value={form.security}
              onChange={(e) => set("security", e.target.value as MailSecurity)}
              className={inputClass}
            >
              {SECURITY.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field
              label={cred.user}
              htmlFor="smtp-user"
              optional={cred.optional}
              hint={cred.userHint}
            >
              <input
                id="smtp-user"
                value={form.username}
                onChange={(e) => set("username", e.target.value)}
                placeholder={cred.userPlaceholder}
                autoComplete="off"
                className={inputClass}
              />
            </Field>
            <Field
              label={cred.pass}
              htmlFor="smtp-pass"
              optional={cred.optional}
              hint={
                s.hasPassword
                  ? "Tersimpan terenkripsi. Kosongkan untuk tetap memakai yang lama."
                  : cred.passHint
              }
            >
              <input
                id="smtp-pass"
                type="password"
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                placeholder={s.hasPassword ? "••••••••" : ""}
                autoComplete="new-password"
                className={inputClass}
              />
            </Field>
          </div>
        </Card>

        <Card icon={UserRound} title="Pengirim" subtitle="Nama dan alamat yang dilihat penerima">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama pengirim" htmlFor="from-name">
              <input
                id="from-name"
                value={form.fromName}
                onChange={(e) => set("fromName", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field
              label="Alamat pengirim"
              htmlFor="from-address"
              optional
              hint="Mailjet: wajib, alamat di domain yang sudah diverifikasi. Gmail: kosongkan atau isi alamat Gmail itu sendiri."
            >
              <input
                id="from-address"
                type="email"
                value={form.fromAddress}
                onChange={(e) => set("fromAddress", e.target.value)}
                placeholder="noreply@fkdmjakarta.id"
                autoComplete="off"
                className={inputClass}
              />
              {freeMailOutsideItsServer(form.fromAddress, form.host) && (
                <p role="alert" className="mt-1.5 text-xs font-semibold text-ondel">
                  Alamat Gmail/Yahoo/Outlook yang dikirim lewat server lain ditandai spam. Pakai
                  alamat di domain sendiri, misalnya noreply@fkdmjakarta.id.
                </p>
              )}
            </Field>
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {s.hasPassword && (
              <button
                type="button"
                onClick={() => persist(form, { password: "" })}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-ondel ring-1 ring-ondel/25 hover:bg-ondel/5"
              >
                Hapus kata sandi
              </button>
            )}
            <button
              type="button"
              disabled={!dirty || save.isPending}
              onClick={() => persist(form, { password: form.password || undefined })}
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
        </Card>

        <Card icon={Send} title="Kirim email uji" subtitle="Memakai pengaturan yang sudah disimpan">
          <div className="flex flex-wrap gap-2">
            <input
              type="email"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              placeholder="alamat@contoh.com"
              className={cn(inputClass, "min-w-64 flex-1 py-2.5")}
            />
            <button
              type="button"
              disabled={!testTo.includes("@") || test.isPending || dirty}
              onClick={runTest}
              className={buttonClass.secondary}
            >
              {test.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <Send className="size-4" aria-hidden="true" />
              )}
              Kirim uji
            </button>
          </div>
          {dirty && (
            <p className="mt-2 text-xs text-tinta/60">
              Simpan perubahan dulu sebelum mengirim uji.
            </p>
          )}
          {result && (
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
          )}
        </Card>
      </div>

      <div className="space-y-4">
        <div
          className={cn(
            "flex items-start gap-3 rounded-2xl px-4 py-3.5 text-sm ring-1",
            inUse || s.env.smtpHost
              ? "bg-kelapa/10 text-[#1d6b4c] ring-kelapa/25"
              : "bg-emas/15 text-malam ring-emas/40",
          )}
        >
          <Mail className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            {inUse ? (
              <>
                Email dikirim lewat{" "}
                <b>
                  {s.host}:{s.port}
                </b>{" "}
                sebagai <b>{s.fromAddress || s.username || "alamat server"}</b>.
              </>
            ) : s.env.smtpHost ? (
              <>
                Memakai server dari pengaturan server: <b>{s.env.smtpHost}</b>
                {s.env.from ? (
                  <>
                    , pengirim <b>{s.env.from}</b>
                  </>
                ) : null}
                .
              </>
            ) : (
              "Belum ada server SMTP. Email hanya dicatat, tidak terkirim."
            )}
          </span>
        </div>
        <MailGuide />
      </div>
      <Toast message={toast.message} />
    </div>
  );
}
