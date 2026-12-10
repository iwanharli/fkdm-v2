// Plain-words labels for the audit log: the log page and its export use the same ones.
import type { auditGroups } from "./contract.ts";

/** What each recorded action means. */
export const AUDIT_ACTION_LABEL: Record<string, string> = {
  "user.create": "Membuat pengguna",
  "user.create_cli": "Membuat akun (baris perintah)",
  "user.update": "Mengubah pengguna",
  "user.remove": "Menghapus pengguna",
  "user.reset_password": "Mengatur ulang kata sandi pengguna",
  "user.reset_two_factor": "Mematikan verifikasi dua langkah pengguna",
  "auth.password_reset": "Mengatur ulang kata sandi (lupa sandi)",
  "auth.password_change": "Mengganti kata sandi sendiri",
  "auth.email_change_request": "Meminta ganti email",
  "auth.email_change": "Mengganti email akun",
  "auth.email_verify": "Memverifikasi email akun",
  "profile.update": "Mengubah profil",
  "profile.avatar": "Mengganti foto profil",
  "profile.avatar_remove": "Menghapus foto profil",
  "profile.avatar_preset": "Memilih avatar sistem",
  "profile.prefs": "Mengubah preferensi notifikasi",
  "auth.sign_in": "Masuk ke aplikasi",
  "profile.biodata": "Mengubah biodata",
  "export.reports": "Mengekspor daftar laporan",
  "export.users": "Mengekspor daftar pengguna",
  "export.audit": "Mengekspor log audit",
  "export.analysis_pdf": "Mengunduh PDF analisis",
  "export.report_pdf": "Mengunduh PDF laporan",
  "attachment.download_original": "Mengunduh foto asli (dengan EXIF)",
  "category.create": "Membuat kategori",
  "category.update": "Mengubah kategori",
  "category.remove": "Menghapus kategori",
  "agency.save": "Menyimpan instansi",
  "agency.remove": "Menghapus instansi",
  "area_alert.create": "Mengirim imbauan wilayah",
  "area_alert.end": "Mengakhiri imbauan wilayah",
  "settings.urgent_emails": "Mengubah email laporan mendesak",
  "settings.rules": "Mengubah tenggat & ambang peringatan",
  "settings.ai": "Mengubah pengaturan analisis AI",
  "settings.ai_reveal": "Membuka kunci API AI",
  "settings.geocode": "Mengubah pengaturan nama jalan",
  "settings.geocode_reveal": "Membuka kunci API LocationIQ",
  "settings.mail": "Mengubah pengaturan email keluar",
  "settings.chat": "Mengubah pengaturan chat",
  "settings.chat_reveal": "Membuka kunci login chat",
  "settings.chat_rooms": "Membuat ruang chat wilayah",
  "settings.chat_handover": "Serah terima admin chat",
  "settings.mail_test": "Mengirim email uji",
  "settings.google": "Mengubah pengaturan login Google",
  "settings.turnstile": "Mengubah pengaturan Turnstile",
  "settings.sentry": "Mengubah pengaturan Sentry",
  "chat.share_report": "Membagikan laporan ke chat",
  "settings.ai_run": "Menjalankan ulang analisis AI",
  "release.create": "Menambah catatan rilis",
  "release.update": "Mengubah catatan rilis",
  "release.delete": "Menghapus catatan rilis",
};

export const AUDIT_GROUP_LABEL: Record<keyof typeof auditGroups, string> = {
  akun: "Akun & akses",
  profil: "Profil & biodata",
  ekspor: "Ekspor & unduhan",
  kategori: "Kategori",
  instansi: "Instansi",
  imbauan: "Imbauan wilayah",
  chat: "Chat",
  sistem: "Pengaturan & rilis",
};

export const AUDIT_ENTITY_LABEL: Record<string, string> = {
  report: "Laporan",
  report_attachment: "Lampiran",
  user: "Pengguna",
  agency: "Instansi",
  category: "Kategori",
  area_alert: "Imbauan",
  setting: "Pengaturan",
  release: "Catatan rilis",
};

const META_LABEL: Record<string, string> = {
  rows: "baris",
  total: "total",
  format: "format",
  filters: "filter",
  columns: "kolom",
  photos: "foto",
  report: "laporan",
  regionCode: "wilayah",
  recipients: "penerima",
};

/** An entry's details in words; with `max`, long values (filters, column lists) are cut short. */
export function auditDetails(meta: Record<string, unknown> | null, max?: number) {
  if (!meta) return "";
  return Object.entries(meta)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => {
      const text =
        typeof v === "boolean"
          ? v
            ? "ya"
            : "tidak"
          : typeof v === "object"
            ? JSON.stringify(v)
            : String(v);
      return `${META_LABEL[k] ?? k}: ${max && text.length > max ? `${text.slice(0, max)}…` : text}`;
    })
    .join(" · ");
}

export const ROLE_LABEL: Record<string, string> = {
  member: "Pelapor",
  admin: "Admin",
  superadmin: "Superadmin",
  viewer: "Pemantau",
};
