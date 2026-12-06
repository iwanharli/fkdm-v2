# FKDM v2

Monorepo aplikasi FKDM: API, worker, web, dan aplikasi Android/iOS.

| Folder                | Isi                                     | Stack                                                             |
| --------------------- | --------------------------------------- | ----------------------------------------------------------------- |
| `apps/api`            | API untuk web dan mobile                | Hono, oRPC, Better Auth                                           |
| `apps/worker`         | Job latar: email, push, AI, PDF/Excel   | BullMQ, Vercel AI SDK, React Email, exceljs, sharp                |
| `apps/web`            | Portal publik, relawan, admin           | Next.js 16, Tailwind 4, shadcn/ui, TanStack Query/Table, MapLibre |
| `apps/mobile`         | APK relawan                             | Expo SDK 58, Expo Router, Uniwind (Tailwind 4)                    |
| `packages/db`         | Skema dan migrasi                       | PostgreSQL 17+ (PostGIS, ltree, pg_trgm, citext), Drizzle ORM     |
| `packages/shared`     | Zod schema dan konstanta bersama        | Zod 4                                                             |
| `packages/api-client` | Client API bertipe untuk web dan mobile | oRPC client, TanStack Query                                       |

## Kebutuhan

- Node.js 22 (`.nvmrc`) dan pnpm 12 (`npm i -g pnpm@12`)
- PostgreSQL **18** dengan PostGIS (mis. [Postgres.app](https://postgresapp.com)); ID memakai `uuidv7()` bawaan PG 18
- Redis (`brew install redis && brew services start redis`)

## Mulai

```sh
pnpm install
cp .env.example .env              # isi DATABASE_URL dengan user Postgres lokal
createdb fkdm_v2
pnpm db:migrate                   # ekstensi + semua tabel
pnpm db:seed                      # 318 wilayah DKI + taksonomi kategori
pnpm dev                          # api :4000, worker, web :3000, Expo
```

Login memakai Better Auth di `http://localhost:4000/api/auth/*`. Halaman web dan layar mobile saat ini hanya memanggil `ping` di API.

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
