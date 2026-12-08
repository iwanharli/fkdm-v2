import { z } from "zod";

/** A static page such as Tentang Kami or Kebijakan Privasi (HTML, sanitised by the API). */
export const contentPage = z.object({
  slug: z.string(),
  title: z.string(),
  body: z.string(),
  isPublished: z.boolean(),
  updatedAt: z.date(),
});
export type ContentPage = z.infer<typeof contentPage>;

export const pageInput = z.object({
  /** The page being edited; empty when creating. */
  originalSlug: z.string().optional(),
  slug: z
    .string()
    .trim()
    .min(2, "Alamat minimal 2 karakter")
    .max(60)
    .regex(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
      "Gunakan huruf kecil, angka, dan tanda hubung, mis. kebijakan-privasi",
    ),
  title: z.string().trim().min(2, "Judul minimal 2 karakter").max(120),
  body: z.string().trim().min(1, "Isi halaman wajib diisi").max(100_000),
  isPublished: z.boolean(),
});

export const faqItem = z.object({
  question: z.string().trim().min(5, "Pertanyaan minimal 5 karakter").max(200),
  answer: z.string().trim().min(5, "Jawaban minimal 5 karakter").max(2000),
});
export type FaqItem = z.infer<typeof faqItem>;
export const faqList = z.array(faqItem).max(50);

/** FAQ shown until superadmins write their own (settings key help.faq). */
export const DEFAULT_FAQ: FaqItem[] = [
  {
    question: "Siapa yang bisa mengirim laporan?",
    answer:
      "Pelapor FKDM yang sudah terdaftar. Masuk dengan ID Anggota dan kata sandi yang diberikan petugas FKDM wilayah Anda.",
  },
  {
    question: "Bagaimana cara mengirim laporan?",
    answer:
      "Masuk, pilih Lapor, lalu ikuti empat langkah: kategori, uraian kejadian, lokasi, dan lampiran foto. Laporan langsung diteruskan ke petugas wilayah.",
  },
  {
    question: "Kenapa lokasi harus dari GPS perangkat?",
    answer:
      "Agar petugas tahu titik kejadian yang sebenarnya. Titik kejadian boleh digeser paling jauh 300 meter dari posisi Anda saat melapor, dan posisi Anda harus diperbarui paling lama 5 menit sebelum laporan dikirim. Aktifkan izin lokasi di browser bila diminta.",
  },
  {
    question: "Lampiran apa saja yang bisa dikirim?",
    answer:
      "Foto (JPG, PNG, WebP) atau PDF, paling banyak 5 berkas dengan ukuran masing-masing hingga 10 MB.",
  },
  {
    question: "Bagaimana saya tahu laporan saya ditindaklanjuti?",
    answer:
      "Buka menu Laporan untuk melihat statusnya: Menunggu, Diterima, atau Ditolak beserta catatan petugas. Anda juga mendapat notifikasi dan email saat laporan ditinjau.",
  },
  {
    question: "Apakah identitas saya dirahasiakan?",
    answer:
      "Ya. Data pribadi hanya dapat dilihat petugas yang berwenang di wilayah laporan, dan tidak ditampilkan kepada publik.",
  },
  {
    question: "Saya lupa kata sandi. Apa yang harus dilakukan?",
    answer:
      "Pilih Lupa kata sandi di halaman masuk, lalu isi ID Anggota atau email Anda. Tautan untuk membuat kata sandi baru dikirim ke email yang terdaftar.",
  },
  {
    question: "Apa itu Chat di menu?",
    answer:
      "Ruang diskusi wilayah tempat pelapor dan petugas berbagi informasi. Anda otomatis masuk ke ruang kelurahan dan kecamatan tempat Anda bertugas.",
  },
];

/** One version's release notes (v1 t_web_version). */
export const releaseItem = z.object({
  text: z.string().trim().min(2, "Isi poin minimal 2 karakter").max(200),
  subtext: z.string().trim().max(500).optional().or(z.literal("")),
});
export const release = z.object({
  id: z.uuid(),
  version: z.string(),
  title: z.string().nullable(),
  headline: z.string().nullable(),
  /** YYYY-MM-DD */
  releasedOn: z.string(),
  items: z.array(releaseItem),
  /** Drafts (not stable) are visible to superadmins only. */
  isStable: z.boolean(),
});
export type Release = z.infer<typeof release>;

export const releaseInput = z.object({
  id: z.uuid().optional(),
  version: z
    .string()
    .trim()
    .min(1, "Versi wajib diisi")
    .max(20)
    .regex(/^v?\d+(\.\d+){0,3}(-[a-z0-9.]+)?$/i, "Format versi mis. 3.0.0"),
  title: z.string().trim().max(120),
  headline: z.string().trim().max(500),
  releasedOn: z.iso.date("Tanggal tidak valid"),
  items: z.array(releaseItem).min(1, "Tambahkan minimal satu poin").max(40),
  isStable: z.boolean(),
});
