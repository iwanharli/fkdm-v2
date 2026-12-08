# FKDM v2

Monorepo aplikasi FKDM: API, worker, web, dan aplikasi Android/iOS.

| Folder                | Isi                                         | Stack                                                             |
| --------------------- | ------------------------------------------- | ----------------------------------------------------------------- |
| `apps/api`            | API untuk web dan mobile                    | Hono, oRPC, Better Auth                                           |
| `apps/worker`         | Job latar: email, push, AI, PDF/Excel       | BullMQ, Vercel AI SDK, React Email, exceljs, sharp                |
| `apps/web`            | Portal publik, pelapor, admin               | Next.js 16, Tailwind 4, shadcn/ui, TanStack Query/Table, MapLibre |
| `apps/mobile`         | APK pelapor                                 | Expo SDK 58, Expo Router, Uniwind (Tailwind 4)                    |
| `packages/db`         | Skema dan migrasi                           | PostgreSQL 17+ (PostGIS, ltree, pg_trgm, citext), Drizzle ORM     |
| `packages/shared`     | Zod schema dan konstanta bersama            | Zod 4                                                             |
| `tools/migrate-v1`    | Salin data v1 (Laravel) ke v2; aman diulang | postgres.js, Drizzle                                              |
| `packages/api-client` | Client API bertipe untuk web dan mobile     | oRPC client, TanStack Query                                       |

## Kebutuhan

- Node.js 22 (`.nvmrc`) dan pnpm 12 (`npm i -g pnpm@12`)
- PostgreSQL **18** dengan PostGIS (mis. [Postgres.app](https://postgresapp.com)); ID memakai `uuidv7()` bawaan PG 18
- Redis (`brew install redis && brew services start redis`)
- Google Chrome (lokal) atau Chromium (server, isi `PDF_CHROME_PATH`) untuk ekspor PDF

## Mulai cepat

```sh
./run.sh          # menyiapkan semuanya bila perlu, lalu menjalankan api + worker + web
./run.sh help     # perintah lain: web, api, mobile, setup, check, migrate-v1
```

### Akun demo (lokal)

`./run.sh demo` membuat atau mereset dua akun di DB lokal:

| Peran                             | ID Anggota | Email               | Kata sandi |
| --------------------------------- | ---------- | ------------------- | ---------- |
| Admin (superadmin, semua wilayah) | `admin`    | `admin@fkdm.test`   | `demo1234` |
| Pelapor (Kel. Pasar Manggis)      | `relawan`  | `relawan@fkdm.test` | `demo1234` |

Hanya untuk pengembangan; skrip menolak berjalan bila `NODE_ENV=production`.

## Mulai (manual)

```sh
pnpm install
cp .env.example .env              # isi DATABASE_URL dengan user Postgres lokal
createdb fkdm_v2
pnpm db:migrate                   # ekstensi + semua tabel
pnpm db:seed                      # 318 wilayah DKI + taksonomi kategori
pnpm dev                          # api :4000, worker, web :3000, Expo
```

Halaman web:

| Route                   | Isi                                                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                     | Landing page                                                                                                                           |
| `/login`                | Login pelapor (ID Anggota) dan petugas (email)                                                                                         |
| `/bantuan`              | Bantuan: FAQ dengan pencarian, tautan halaman informasi                                                                                |
| `/halaman/[slug]`       | Halaman statis (Tentang Kami, Kebijakan Privasi, ...), dikelola di Pengaturan                                                          |
| `/forgot-password`      | Lupa kata sandi: ID Anggota atau email, tautan reset dikirim ke email terdaftar                                                        |
| `/reset-password`       | Buat kata sandi baru dari tautan email (60 menit, sekali pakai)                                                                        |
| `/reports/new`          | Form laporan 4 langkah (khusus pelapor; petugas dialihkan ke panel). Lokasi wajib dari GPS perangkat; titik kejadian maks. 50 m dari posisi pelapor                   |
| `/reports`              | Laporan: milik sendiri, ditandai untuk saya, dan laporan wilayah (koordinator)                                                         |
| `/reports/[kode]`       | Detail laporan: keputusan, pelapor ditandai, komentar; koordinator bisa menandai pelapor                                               |
| `/chat`                 | Chat wilayah (Matrix): ruang wilayah + pesan belum dibaca, buka FKDM Web Chat                                                          |
| `/notifications`        | Notifikasi (mis. laporan diterima/ditolak)                                                                                             |
| `/profile`              | Profil pelapor: nama & nomor HP, ganti kata sandi, verifikasi dua langkah, perangkat                                                   |
| `/admin`                | Panel petugas: dashboard ringkasan (admin, superadmin, pemantau; dibatasi wilayah)                                                     |
| `/admin/reports`        | Daftar laporan: cari, filter (status, kategori, wilayah, periode, mendesak), urutan; filter tersimpan di browser                         |
| `/admin/reports/[kode]` | Detail laporan: foto, peta (titik kejadian + posisi pelapor), riwayat, terima/tolak (pemantau hanya melihat)                           |
| `/admin/map`            | Peta Sebaran: wilayah bertingkat (kota → kecamatan → kelurahan), klaster laporan, panel ringkasan                                      |
| `/admin/analysis`       | Analisis: tren, komposisi, sub-kategori & kecamatan teratas, kata kunci, ringkasan mingguan                                            |
| `/admin/analysis/ringkasan`| Riwayat ringkasan mingguan wilayah tugas (AI atau template)                                                                            |
| `/admin/members`        | Pelapor: peringkat menurut laporan diterima, sesuai wilayah & periode di topbar                                                        |
| `/admin/members/[kode]` | Detail pelapor: profil, peringkat, angka sepanjang waktu, tren bulanan, bidang, laporan                                                |
| `/admin/chat`           | Chat petugas: ruang wilayah tugas, pesan belum dibaca, buka FKDM Web Chat                                                              |
| `/admin/users`          | Pengguna (superadmin): tabel sort/filter/paginasi, tambah/ubah, reset sandi, nonaktifkan/hapus, impor Excel massal                     |
| `/admin/categories`     | Kategori (superadmin): pohon kategori, filter jenis/tingkat/status, tambah sub, ubah, nonaktifkan, hapus bila belum dipakai            |
| `/admin/changelog`      | Catatan rilis; superadmin menambah dan mengubah versi                                                                                  |
| `/admin/settings`       | Pengaturan (superadmin): halaman publik, FAQ Bantuan, email laporan mendesak                                                           |
| `/admin/notifications`  | Semua notifikasi petugas (laporan baru/mendesak di wilayahnya), per hari                                                               |
| `/admin/profile`        | Profil petugas: nama & nomor HP, ganti kata sandi, verifikasi dua langkah, perangkat                                                   |

URL v1 `/laporkan`, `/laporan`, `/area-relawan`, dan area anggota `/profile/...` (laporan, notifikasi, chat, pengaturan) dialihkan permanen ke route baru. Link laporan v1 `/laporan/view/<kode>` (juga QR di PDF v1) meminta login, lalu membuka laporan di panel petugas atau halaman pelapor; detail laporan tidak publik. Login lewat `POST /auth/sign-in` di API
(menerima ID Anggota atau email); endpoint Better Auth lain tetap di `/api/auth/*`. Lampiran laporan disimpan di
`storage/` (abaikan oleh git) sampai object storage tersedia.

Ekspor: `GET /exports/reports/<kode>.pdf[?photos=0]` (siapa pun yang boleh membuka laporan) dan
`POST /exports/reports` (petugas; daftar laporan sesuai filter sebagai Excel, CSV, atau PDF dokumentasi maks. 100
laporan). PDF dibuat Chrome headless di API (maks. 2 sekaligus); NIK tidak pernah diekspor; setiap ekspor tercatat
di audit log.

Untuk HP fisik, isi `EXPO_PUBLIC_API_URL` di `apps/mobile/.env` dengan IP LAN komputer (mis. `http://192.168.1.10:4000`).

## Perintah

| Perintah                            | Fungsi                            |
| ----------------------------------- | --------------------------------- |
| `pnpm dev`                          | Jalankan semua app                |
| `pnpm build`                        | Build api, worker, web            |
| `pnpm typecheck`                    | Cek tipe semua paket              |
| `pnpm check` / `pnpm format`        | Lint + format (Biome)             |
| `pnpm test`                         | Vitest                            |
| `pnpm db:generate`                  | Buat migrasi dari perubahan skema |
| `pnpm db:migrate`                   | Jalankan migrasi                  |
| `pnpm db:studio`                    | Drizzle Studio                    |
| `pnpm --filter @fkdm/mobile doctor` | Cek kesehatan proyek Expo         |

## Menambah endpoint API

1. Tulis input/output di `packages/shared/src/contract.ts`.
2. Implementasikan di `apps/api/src/router.ts` (`os.<nama>.handler(...)`; pakai `.use(authed)` untuk yang butuh login).
3. Web/mobile langsung bisa memanggil lewat `orpc.<nama>` dengan tipe yang sudah benar.

Web dan mobile tidak boleh mengimpor kode dari `apps/api` atau `packages/db`; semua lewat kontrak.

## Migrasi data v1

`V1_DATABASE_URL` menunjuk DB v1 dengan **user read-only**. Skrip mencocokkan baris lewat kode v1
(`user_code`, `issue_code`), jadi bisa dijalankan berulang sampai cutover. Selalu mulai dengan
`pnpm migrate:v1:dry` dan baca daftar peringatan di akhir output.

- Password v1 (bcrypt `$2y$`) tetap bisa dipakai login; password baru memakai scrypt.
- File lampiran hanya dicatat barisnya (`storage_key` = path v1); salin file ke object storage terpisah.
- Log aktivitas dan log email v1 tidak dimigrasi.
