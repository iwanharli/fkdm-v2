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
  `analysis.ts`, `map.ts`, `notifications.ts`. Helper SQL (`rows`, `trendPoints`, `scopeLabel`) di `sql.ts`.
- Peran: `staffRoles`/`isStaff` di `@fkdm/shared`; cakupan wilayah petugas lewat `staffScope` (`reports.ts`).
- Web bersama: `lib/format.ts` (tanggal, angka, `shortRegion`, label tren, `ROLE_LABEL`), `lib/periods.ts`,
  `lib/use-sign-out.ts`; `components/ui` (`Card`, `Select`, form), `components/report` (badge status +
  `STATUS_LABEL`, bagian detail laporan), `components/admin` (shell, grafik, `PeriodPicker`), `components/map`.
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
