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
                  setForm({ ...form, host: p.host, port: String(p.port), security: p.security })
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
            <Field label="Nama pengguna" htmlFor="smtp-user" optional>
              <input
                id="smtp-user"
                value={form.username}
                onChange={(e) => set("username", e.target.value)}
                placeholder="akun@fkdmjakarta.id"
                autoComplete="off"
                className={inputClass}
              />
            </Field>
            <Field
              label="Kata sandi"
              htmlFor="smtp-pass"
              optional
              hint={
                s.hasPassword
                  ? "Tersimpan terenkripsi. Kosongkan untuk tetap memakai yang lama."
                  : "Untuk Gmail pakai App Password, bukan sandi akun."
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
              hint="Kosong: memakai nama pengguna. Gmail hanya mengizinkan alamat akunnya sendiri."
            >
              <input
                id="from-address"
                type="email"
                value={form.fromAddress}
                onChange={(e) => set("fromAddress", e.target.value)}
                placeholder="no-reply@fkdmjakarta.id"
                className={inputClass}
              />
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
        <div className="rounded-2xl bg-white p-4 text-sm text-tinta/75 ring-1 ring-malam/[0.07]">
          <p className="font-bold text-malam">Supaya tidak masuk spam</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Pakai alamat pengirim di domain sendiri, misalnya no-reply@fkdmjakarta.id.</li>
            <li>Atur SPF dan DKIM di DNS domain sesuai petunjuk penyedia email.</li>
            <li>Setelah mengubah, kirim email uji ke Gmail dan periksa foldernya.</li>
          </ul>
        </div>
      </div>
      <Toast message={toast.message} />
    </div>
  );
}
