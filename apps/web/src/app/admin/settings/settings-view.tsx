"use client";

import { PageHeader } from "@/components/admin/page-header";
import { AiTab } from "./ai-tab";
import { AiUsageTab } from "./ai-usage-tab";
import { ChatTab } from "./chat-tab";
import { FaqTab } from "./faq-tab";
import { GeocodeTab } from "./geocode-tab";
import { MailTab } from "./mail-tab";
import { NotificationsTab } from "./notifications-tab";
import { PagesTab } from "./pages-tab";
import { RulesTab } from "./rules-tab";

const SECTIONS = {
  halaman: { subtitle: "Halaman publik seperti Tentang dan Kebijakan Privasi", view: PagesTab },
  bantuan: { subtitle: "Pertanyaan yang sering diajukan di halaman Bantuan", view: FaqTab },
  notifikasi: {
    subtitle: "Siapa saja yang menerima email laporan mendesak",
    view: NotificationsTab,
  },
  aturan: { subtitle: "Tenggat tinjau dan ambang peringatan dini", view: RulesTab },
  email: {
    subtitle: "Server SMTP dan alamat pengirim untuk semua email aplikasi",
    view: MailTab,
  },
  chat: {
    subtitle: "Chat wilayah Matrix: homeserver, token admin, klien chat, dan ruang wilayah",
    view: ChatTab,
  },
  lokasi: {
    subtitle: "Nama jalan otomatis di form laporan: kunci LocationIQ dan pemakaiannya",
    view: GeocodeTab,
  },
  "ai-penggunaan": {
    subtitle: "Saldo DeepSeek, biaya, token, dan riwayat setiap panggilan AI",
    view: AiUsageTab,
  },
  ai: {
    subtitle: "Analisis mingguan dengan AI: kunci API, model, dan data yang dikirim",
    view: AiTab,
  },
};

/** Superadmin settings, one section per route; the menu shows them as tabs. */
export function SettingsView({ section }: { section: keyof typeof SECTIONS }) {
  const { subtitle, view: View } = SECTIONS[section];
  return (
    <>
      <PageHeader title="Pengaturan sistem" subtitle={subtitle} />
      <View />
    </>
  );
}
