# fkdm-v2

Versi baru aplikasi FKDM (pengganti `../fkdm`, Laravel). Monorepo TypeScript:
API Hono + oRPC, worker BullMQ, web Next.js, mobile Expo, PostgreSQL + Drizzle.
Rencana dan skema target: vault `~/Harlixuan/PROJECT/_DOCS/fkdm/fkdm - Rencana v2.md`.

## Cara kerja

- Pakai skill `ponytail` (kode) dan `caveman` (gaya jawaban).
- Nama file, variabel, fungsi, tabel, dan kolom dalam bahasa Inggris. Teks UI bahasa Indonesia.
- Tanpa Docker. Layanan lokal: Postgres.app (PostGIS) dan Redis dari Homebrew.
- DB lokal v2 bernama `fkdm_v2`. DB `fkdm` di Postgres.app adalah salinan v1: jangan diubah.
- Next.js dan Expo berubah cepat: baca `apps/web/AGENTS.md` dan `apps/mobile/AGENTS.md` sebelum menulis kode di sana.
- Jangan hentikan proses yang dijalankan user (`./run.sh`, `next dev` :3000, API :4000, worker, Expo :8081). Tanpa `pkill`/`killall` berdasarkan pola. Server verifikasi sendiri jalankan di port lain (web 3100, API 4100) dan hentikan hanya PID yang dimulai sendiri. Jika dev server user hidup, andalkan hot reload.
- Sebelum menyatakan selesai: `pnpm check`, `pnpm typecheck`, `pnpm test`.
- Endpoint baru: kontrak di `packages/shared/src/contract.ts`, implementasi di `apps/api/src/router.ts`. Web/mobile tidak mengimpor `apps/api` atau `packages/db`.
- Nilai enum hanya didefinisikan di `packages/shared/src/enums.ts`.
- Perubahan skema: ubah `packages/db/src/schema`, lalu `pnpm db:generate` dan `pnpm db:migrate`. Jangan edit migrasi yang sudah dijalankan.

## Struktur kode

- API (`apps/api/src`): `router.ts` hanya menyambungkan kontrak ke fungsi. Logika per domain di
  `reports.ts` (buat/daftar/detail/tinjau, akses petugas vs pelapor, `reportFilters`), `dashboard.ts`,
  `analysis.ts`, `map.ts`, `notifications.ts`, `management.ts` (pengguna & kategori, superadmin),
  `user-import.ts` (impor Excel), `profile.ts` (profil sendiri), `forgot-password.ts` (lupa sandi via ID
  Anggota/email). Helper SQL (`rows`, `trendPoints`, `scopeLabel`, `TZ`) di `sql.ts`. `rate-limit.ts` untuk
  batas percobaan. Pekerjaan latar ke worker lewat `queue.ts` (`sendEmail`); job & payload di `@fkdm/shared`
  (`jobs.ts`). Hook keamanan (reset/ganti sandi: audit + email, cabut sesi) di `auth.ts`.
- Worker (`apps/worker/src`): `index.ts` memetakan nama job ke handler; email di `mail/` (template HTML +
  teks, `nodemailer` dari `SMTP_URL`).
- Peran: `staffRoles`/`isStaff` di `@fkdm/shared`; cakupan wilayah petugas lewat `staffScope` (`reports.ts`).
  `randomPassword` juga di `@fkdm/shared` (dipakai web dan API).
- Web bersama:
  - `lib/`: `format.ts` (tanggal, angka, `shortRegion`, `initials`, `ROLE_LABEL`), `periods.ts`,
    `api.ts` (`orpc`, `apiErrorMessage`), `use-url-filters.ts` (filter di URL), `use-sign-out.ts`,
    `user-import-excel.ts`.
  - `components/ui`: `Card` (`tone="navy"`, `busy`), `DataTable` (TanStack Table v9), `Pagination`,
    `Dialog`/`ConfirmDialog`, `Toast`, `IconButton`, `Popover`, `PagerBar`, `AnimatedNumber`, `Select`, form.
  - `components/admin`: `AdminShell` (sidebar + topbar tetap; hanya `<main>` yang bergulir),
    `PageHeader` (dirender ke topbar lewat portal; berisi `HeaderControls`: notifikasi & akun),
    `header-controls.tsx` (`PeriodMenu`, bisa dengan rentang tanggal), `RegionSelects` (kota → kecamatan →
    kelurahan untuk topbar; mengunci wilayah petugas), `PeriodPicker`, `charts.tsx`, `RegionPicker`, `SuperadminOnly`.
  - `components/account` (`ProfileForm`, `ChangePasswordCard`, `SessionsCard`, dipakai admin & relawan),
    `components/auth-layout.tsx` + `auth-card.tsx` (login, lupa & reset sandi), `ui/password-input.tsx`.
  - `components/report` (badge status + `STATUS_LABEL`, bagian detail laporan), `components/map`,
    `components/landing` (termasuk `Skyline`/`Monas`, beri `id` unik bila dipakai lebih dari sekali).
- Halaman admin: komponen khusus satu halaman di folder rute (`users/`, `categories/`); dashboard di
  folder privat `app/admin/_dashboard/`.
- Halaman di balik login (admin & relawan) mengekspor `instant = false`: shell baru merender isi setelah
  akun dimuat, jadi validasi instant navigation Next tidak bisa berjalan.
- Filter wilayah & periode bersifat global (`components/admin/global-filters.tsx`: `GlobalFiltersProvider` di
  `AdminShell`, disimpan di sessionStorage). Halaman data (dashboard, laporan, peta, analisis) memasang
  `<GlobalFilters />` di `PageHeader` dan membaca `useGlobalFilters().query`. Jangan simpan wilayah/periode
  di state halaman atau URL; filter lain milik halaman (status, kategori, …) tetap di URL.
- `PageHeader`: judul + subjudul, tanpa eyebrow.
- Nama wilayah dari API selalu nama lengkap; pendekkan di web dengan `shortRegion`.

## Git

- JANGAN tambahkan baris `Co-Authored-By`, `Claude-Session`, atau
  "Generated with Claude Code" di pesan commit maupun deskripsi PR.
- Format commit: Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
- Jangan commit `.env`, rahasia, data pribadi, atau file build.
- Jangan push atau force-push tanpa diminta.

## Dokumentasi

- Vault: `~/Harlixuan/PROJECT/_DOCS/fkdm/` (Obsidian).
- Setelah perubahan perilaku atau keputusan stack: perbarui `fkdm - Rencana v2.md` dan Changelog di `fkdm.md`.
- Jangan tulis nilai rahasia; cukup nama variabel.
