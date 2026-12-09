"use client";

import { BookOpen, Check, ChevronDown, Copy } from "lucide-react";
import { type ReactNode, useState } from "react";
import { cn } from "@/lib/utils";

type Provider = "mailjet" | "gmail" | "mailpit";

const TABS: { id: Provider; label: string }[] = [
  { id: "mailjet", label: "Mailjet" },
  { id: "gmail", label: "Gmail" },
  { id: "mailpit", label: "Uji lokal" },
];

const DNS: { type: string; name: string; value: string; note: string }[] = [
  {
    type: "TXT",
    name: "@",
    value: "v=spf1 include:spf.mailjet.com ~all",
    note: "SPF. Bila domain sudah punya SPF, cukup tambahkan include:spf.mailjet.com.",
  },
  {
    type: "TXT",
    name: "mailjet._domainkey",
    value: "(nilai DKIM dari Mailjet)",
    note: "DKIM. Salin nilainya persis dari halaman domain di Mailjet.",
  },
  {
    type: "TXT",
    name: "_dmarc",
    value: "v=DMARC1; p=none",
    note: "DMARC, disarankan. Bisa diperketat nanti setelah email lancar.",
  },
];

export function CopyText({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  const copyable = !text.startsWith("(");
  return (
    <span className="flex items-start gap-1.5">
      <code className="min-w-0 flex-1 rounded-md bg-krem/70 px-2 py-1 font-mono text-xs break-all text-malam">
        {text}
      </code>
      {copyable && (
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(text).catch(() => {});
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          }}
          className="shrink-0 rounded-md p-1 text-tinta/60 hover:bg-malam/5 hover:text-malam"
          title="Salin"
          aria-label={`Salin ${text}`}
        >
          {done ? (
            <Check className="size-3.5 text-kelapa" aria-hidden="true" />
          ) : (
            <Copy className="size-3.5" aria-hidden="true" />
          )}
        </button>
      )}
    </span>
  );
}

export function Steps({ children }: { children: ReactNode[] }) {
  return (
    <ol className="space-y-3">
      {children.map((step, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed list of steps
        <li key={i} className="flex items-start gap-2.5">
          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-malam text-[11px] font-bold text-white tabular-nums">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1 text-sm leading-6 text-tinta/80">{step}</div>
        </li>
      ))}
    </ol>
  );
}

function FieldMap({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="mt-2 divide-y divide-malam/[0.06] rounded-xl ring-1 ring-malam/[0.08]">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2 px-3 py-2 text-xs">
          <dt className="font-semibold text-tinta/60">{k}</dt>
          <dd className="min-w-0 break-words text-malam">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const b = (t: string) => <b className="text-malam">{t}</b>;

function Mailjet() {
  return (
    <Steps>
      {[
        <>
          Daftar di {b("mailjet.com")}. Paket gratis: 200 email per hari (6.000 per bulan), cukup
          untuk verifikasi, reset sandi, dan notifikasi.
        </>,
        <>
          Buka {b("Senders & Domains")}, lalu {b("Add domain")}, dan isi {b("fkdmjakarta.id")}.
        </>,
        <>
          Tambahkan rekaman berikut di panel DNS domain, lalu tunggu status {b("Verified")} (bisa
          beberapa menit sampai 24 jam).
          <div className="mt-2 space-y-2.5">
            {DNS.map((r) => (
              <div key={r.name} className="rounded-xl bg-white p-2.5 ring-1 ring-malam/[0.08]">
                <p className="text-xs font-bold text-malam">
                  {r.type} <span className="font-mono font-semibold">{r.name}</span>
                </p>
                <div className="mt-1">
                  <CopyText text={r.value} />
                </div>
                <p className="mt-1 text-xs text-tinta/60">{r.note}</p>
              </div>
            ))}
          </div>
        </>,
        <>
          Ambil kunci di menu {b("API")}, lalu {b("API Key Management")}: API Key dan Secret Key.
        </>,
        <>
          Isi form di kiri: klik {b("Isi cepat: Mailjet")}, lalu lengkapi:
          <FieldMap
            rows={[
              ["Server", <CopyText key="h" text="in-v3.mailjet.com" />],
              ["Port", "587, STARTTLS"],
              ["API Key", "salin dari API Key Management"],
              ["Secret Key", "salin dari halaman yang sama"],
              ["Saklar", "nyalakan Pakai server SMTP di bawah"],
              ["Pengirim", <CopyText key="f" text="noreply@fkdmjakarta.id" />],
            ]}
          />
        </>,
        <>
          Nyalakan {b("Pakai server SMTP di bawah")}, klik {b("Simpan pengaturan")}, lalu{" "}
          {b("Kirim uji")} ke Gmail dan pastikan masuk kotak utama, bukan Spam.
        </>,
      ]}
    </Steps>
  );
}

function Gmail() {
  return (
    <Steps>
      {[
        <>
          Cocok untuk uji coba atau volume kecil (sekitar 500 email per hari). Alamat pengirim harus
          alamat Gmail itu sendiri, jadi kurang resmi untuk produksi.
        </>,
        <>Aktifkan {b("Verifikasi 2 Langkah")} di myaccount.google.com, menu Keamanan.</>,
        <>
          Buat {b("Sandi Aplikasi")} (App Password) di myaccount.google.com/apppasswords. Salin 16
          huruf yang muncul.
        </>,
        <>
          Isi form: klik {b("Isi cepat: Gmail")}, lalu:
          <FieldMap
            rows={[
              ["Server", <CopyText key="h" text="smtp.gmail.com" />],
              ["Port", "587, STARTTLS"],
              ["Alamat Gmail", "alamat Gmail lengkap"],
              ["App Password", "Sandi Aplikasi 16 huruf (bukan sandi akun)"],
              ["Pengirim", "kosongkan atau sama dengan alamat Gmail"],
            ]}
          />
        </>,
        <>Simpan, lalu {b("Kirim uji")}.</>,
      ]}
    </Steps>
  );
}

function Mailpit() {
  return (
    <Steps>
      {[
        <>Untuk komputer pengembang saja: email ditangkap, tidak terkirim ke inbox sungguhan.</>,
        <>
          Pasang dan jalankan: <CopyText text="brew install mailpit && mailpit" />
        </>,
        <>
          Klik {b("Isi cepat: Mailpit")} (127.0.0.1, port 1025, tanpa enkripsi), tanpa nama pengguna
          dan kata sandi. Simpan.
        </>,
        <>
          Semua email terlihat di <CopyText text="http://localhost:8025" />
        </>,
      ]}
    </Steps>
  );
}

const PROBLEMS: [string, string][] = [
  [
    "Invalid login / authentication failed",
    "Nama pengguna atau kata sandi salah. Mailjet: pakai API Key dan Secret Key. Gmail: pakai Sandi Aplikasi, bukan sandi akun.",
  ],
  [
    "Sender not authorized / pengirim ditolak",
    "Alamat pengirim belum diverifikasi di penyedia. Di Mailjet, tunggu domain berstatus Verified atau tambahkan alamatnya di Senders.",
  ],
  [
    "Connection timeout / ECONNREFUSED",
    "Alamat server atau port salah, atau port diblokir jaringan server. Coba 587 (STARTTLS) atau 465 (SSL/TLS).",
  ],
  [
    "Terkirim tapi masuk Spam",
    "SPF, DKIM, atau DMARC belum benar. Periksa status domain di Mailjet dan pakai alamat pengirim di domain sendiri.",
  ],
];

/** How to set up outgoing email with a provider, next to the settings form. */
export function MailGuide() {
  const [tab, setTab] = useState<Provider>("mailjet");
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-malam/[0.07]">
      <p className="flex items-center gap-2 font-bold text-malam">
        <BookOpen className="size-4" aria-hidden="true" /> Panduan pengaturan
      </p>
      <div className="mt-3 flex gap-1 rounded-xl bg-krem/60 p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex-1 rounded-lg px-2 py-1.5 text-xs font-bold transition",
              tab === t.id ? "bg-white text-malam shadow-sm" : "text-tinta/60 hover:text-malam",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "mailjet" && (
        <p className="mt-3 rounded-xl bg-kelapa/10 px-3 py-2 text-xs text-[#1d6b4c]">
          Disarankan untuk produksi: email resmi dari alamat domain sendiri.
        </p>
      )}
      <div className="mt-4">
        {tab === "mailjet" ? <Mailjet /> : tab === "gmail" ? <Gmail /> : <Mailpit />}
      </div>

      <details className="group mt-5 rounded-xl ring-1 ring-malam/[0.08]">
        <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm font-bold text-malam">
          Masalah umum saat Kirim uji
          <ChevronDown className="size-4 transition group-open:rotate-180" aria-hidden="true" />
        </summary>
        <ul className="space-y-3 px-3 pb-3">
          {PROBLEMS.map(([p, fix]) => (
            <li key={p} className="text-xs leading-5">
              <p className="font-mono font-semibold text-ondel-2">{p}</p>
              <p className="text-tinta/75">{fix}</p>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
