"use client";

import { PageHeader } from "@/components/admin/page-header";
import { AgenciesTab } from "./agencies-tab";
import { AiTab } from "./ai-tab";
import { AiUsageTab } from "./ai-usage-tab";
import { ChatTab } from "./chat-tab";
import { FaqTab } from "./faq-tab";
import { GeocodeTab } from "./geocode-tab";
import { GoogleTab } from "./google-tab";
import { MailTab } from "./mail-tab";
import { NotificationsTab } from "./notifications-tab";
import { PagesTab } from "./pages-tab";
import { RulesTab } from "./rules-tab";
import { SecurityTab } from "./security-tab";

const SECTIONS = {
  halaman: {
    title: "Halaman Publik",
    subtitle: "Halaman publik seperti Tentang dan Kebijakan Privasi",
    view: PagesTab,
  },
  bantuan: {
    title: "Tanya Jawab",
    subtitle: "Pertanyaan yang sering diajukan di halaman Bantuan",
    view: FaqTab,
  },
  notifikasi: {
    title: "Penerima Laporan Mendesak",
    subtitle: "Siapa saja yang menerima email laporan mendesak",
    view: NotificationsTab,
  },
  instansi: {
    title: "Instansi",
    subtitle: "Instansi pelaksana dan kategori laporan yang menjadi urusannya",
    view: AgenciesTab,
  },
  aturan: {
    title: "Tenggat & Peringatan Dini",
    subtitle: "Tenggat tinjau dan ambang peringatan dini",
    view: RulesTab,
  },
  email: {
    title: "Server Email",
    subtitle: "Server SMTP dan alamat pengirim untuk semua email aplikasi",
    view: MailTab,
  },
  google: {
    title: "Login Google",
    subtitle: "Masuk dengan akun Google: OAuth client dari Google Cloud",
    view: GoogleTab,
  },
  keamanan: {
    title: "Turnstile & Sentry",
    subtitle: "Penangkal bot di login dan laporan galat aplikasi",
    view: SecurityTab,
  },
  chat: {
    title: "Chat Matrix",
    subtitle: "Chat wilayah Matrix: homeserver, token admin, klien chat, dan ruang wilayah",
    view: ChatTab,
  },
  lokasi: {
    title: "Geocoding",
    subtitle: "Nama jalan otomatis di form laporan: kunci LocationIQ dan pemakaiannya",
    view: GeocodeTab,
  },
  "ai-penggunaan": {
    title: "Biaya AI",
    subtitle: "Saldo DeepSeek, biaya, token, dan riwayat setiap panggilan AI",
    view: AiUsageTab,
  },
  ai: {
    title: "Analisis AI",
    subtitle: "Analisis mingguan dengan AI: kunci API, model, dan data yang dikirim",
    view: AiTab,
  },
};

/** Superadmin settings, one section per route; the menu shows them as tabs. */
export function SettingsView({ section }: { section: keyof typeof SECTIONS }) {
  const { title, subtitle, view: View } = SECTIONS[section];
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} />
      <View />
    </>
  );
}
