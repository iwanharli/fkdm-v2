// Landing page copy. Text comes from the v1 portal; categories mirror packages/db/seed-data.
// shortcut: categories are copied here, not fetched; switch to the API once it lists categories.

export const NAV_LINKS = [
  { href: "/#tentang", label: "Tentang" },
  { href: "/#alur", label: "Satu Pintu" },
  { href: "/#cara-lapor", label: "Cara Lapor" },
  { href: "/#kategori", label: "Kategori" },
  { href: "/#visi-misi", label: "Visi & Misi" },
] as const;

export const HERO_TEXT =
  "Platform resmi Forum Kewaspadaan Dini Masyarakat (FKDM) Provinsi Jakarta. Laporkan potensi ancaman, kerawanan sosial, gangguan ketertiban, atau indikasi dini yang dapat mengganggu keamanan dan ketenteraman masyarakat.";

export const ABOUT_TEXT =
  "Dalam rangka memperingati 500 Tahun Kota Jakarta, FKDM Jakarta hadir sebagai garda terdepan dalam mendeteksi dini potensi gangguan keamanan, sosial, politik, ekonomi, hingga kebencanaan. FKDM menjadi jembatan terpercaya antara warga dan Pemerintah Provinsi Jakarta agar informasi strategis ditindaklanjuti dengan cepat, tepat, dan penuh kerahasiaan.";

export const PILLARS = [
  {
    title: "Cepat",
    text: "Laporan pelapor langsung masuk ke sistem dan diterima petugas wilayah tanpa antre berkas.",
  },
  {
    title: "Tepat",
    text: "Setiap laporan dipetakan menurut bidang dan wilayah, sehingga sampai ke pihak yang berwenang.",
  },
  {
    title: "Rahasia",
    text: "Informasi strategis ditangani dengan penuh kerahasiaan sesuai komitmen FKDM Jakarta.",
  },
] as const;

export const FLOW = [
  { level: "Pelapor", note: "Melihat dan melaporkan gejala di lingkungannya" },
  { level: "Kelurahan", note: "Laporan diterima dan diverifikasi" },
  { level: "Kecamatan", note: "Dikoordinasikan lintas kelurahan" },
  { level: "Kota Administrasi", note: "Ditangani bersama perangkat daerah" },
  { level: "Provinsi", note: "Dipantau untuk kebijakan Jakarta" },
] as const;

export const STEPS = [
  {
    title: "Masuk sebagai pelapor",
    text: "Gunakan akun pelapor FKDM Anda di Area Pelapor.",
  },
  {
    title: "Ceritakan kejadiannya",
    text: "Tulis judul, uraian, dan waktu kejadian, lalu pilih kategori yang sesuai.",
  },
  {
    title: "Tandai lokasi & lampirkan foto",
    text: "Lokasi GPS terisi otomatis; tambahkan foto atau dokumen pendukung.",
  },
  {
    title: "Pantau tindak lanjutnya",
    text: "Status laporan dan catatan petugas tampil di akun Anda, disertai notifikasi.",
  },
] as const;

export const EARLY_WARNING = {
  code: "IA",
  name: "Informasi Awal",
  description: "Potensi ancaman menurut bidang IPOLEKSOSBUDKAM.",
  fields: [
    {
      name: "Ideologi",
      color: "#8E24AA",
      items: ["Radikalisme & Ekstremisme", "Aliran Kepercayaan", "Separatisme"],
    },
    {
      name: "Politik",
      color: "#3949AB",
      items: ["Dinamika Pemilu / Pilkada", "Aksi Massa & Unjuk Rasa", "Konflik Kebijakan"],
    },
    {
      name: "Ekonomi",
      color: "#00897B",
      items: [
        "Stabilitas Komoditas Pangan",
        "Distribusi Energi & Logistik",
        "Sengketa Agraria",
        "Ketenagakerjaan",
      ],
    },
    {
      name: "Sosial",
      color: "#F9A825",
      items: [
        "Sentimen SARA",
        "Ketertiban Komunal",
        "Provokasi Digital",
        "Kesehatan Masyarakat & Wabah",
      ],
    },
    { name: "Budaya", color: "#6D4C41", items: ["Konflik Adat", "Degradasi Norma"] },
    {
      name: "Keamanan",
      color: "#C62828",
      items: [
        "Kriminalitas Berbahaya",
        "Narkotika & Sindikat",
        "Kejahatan Lingkungan & Bencana",
        "Ancaman Objek Vital",
      ],
    },
  ],
} as const;

export const INCIDENT_REPORTS = {
  code: "LK",
  name: "Laporan Kejadian",
  description: "Kejadian dan kegiatan menurut seksi kelurahan/kecamatan.",
  sections: [
    {
      name: "Pemerintahan",
      color: "#1E88E5",
      text: "Administrasi wilayah, ketenteraman & ketertiban, piket, dan rapat koordinasi.",
    },
    { name: "Kesra", color: "#43A047", text: "Kesehatan, sosial, pendidikan, dan keagamaan." },
    {
      name: "Kesbang",
      color: "#5E35B1",
      text: "Pemantauan wilayah, kewaspadaan dini, dan kehidupan politik.",
    },
    {
      name: "Ekbang",
      color: "#FB8C00",
      text: "Infrastruktur, lingkungan, kebersihan, dan fasilitas umum.",
    },
  ],
} as const;

/** From the region seed: 5 cities + Kepulauan Seribu regency, 44 districts, 267 villages. */
export const COVERAGE = [
  { value: 6, label: "Wilayah administrasi" },
  { value: 44, label: "Kecamatan" },
  { value: 267, label: "Kelurahan" },
] as const;

export const VISION =
  "Terwujudnya Jakarta yang aman, tangguh, dan harmonis melalui deteksi dini potensi kerawanan.";

export const MISSIONS = [
  "Melakukan deteksi dini potensi ancaman dan kerawanan di wilayah Jakarta.",
  "Mendorong kolaborasi masyarakat dan pemerintah dalam penanganan informasi strategis.",
  "Memastikan pelaporan cepat dan terkoordinasi kepada instansi terkait.",
  "Meningkatkan kesiapsiagaan dan partisipasi publik menjaga ketenteraman kota.",
] as const;

export const MARQUEE = [
  "Ideologi",
  "Politik",
  "Ekonomi",
  "Sosial",
  "Budaya",
  "Keamanan",
  "Pemerintahan",
  "Kesra",
  "Kesbang",
  "Ekbang",
] as const;
