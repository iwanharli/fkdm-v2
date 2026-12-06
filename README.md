# FKDM v2

Monorepo aplikasi FKDM: API, worker, web, dan aplikasi Android/iOS.

| Folder | Isi | Stack |
|---|---|---|
| `apps/api` | API untuk web dan mobile | Hono, oRPC, Better Auth |
| `apps/worker` | Job latar: email, push, AI, PDF/Excel | BullMQ, Vercel AI SDK, React Email, exceljs, sharp |
| `apps/web` | Portal publik, relawan, admin | Next.js 16, Tailwind 4, shadcn/ui, TanStack Query/Table, MapLibre |
| `apps/mobile` | APK relawan | Expo SDK 58, Expo Router, Uniwind (Tailwind 4) |
| `packages/db` | Skema dan migrasi | PostgreSQL 17+ (PostGIS, ltree, pg_trgm, citext), Drizzle ORM |
| `packages/shared` | Zod schema dan konstanta bersama | Zod 4 |
| `packages/api-client` | Client API bertipe untuk web dan mobile | oRPC client, TanStack Query |

## Kebutuhan

- Node.js 22 (`.nvmrc`) dan pnpm 12 (`npm i -g pnpm@12`)
- PostgreSQL dengan PostGIS (mis. [Postgres.app](https://postgresapp.com))
- Redis (`brew install redis && brew services start redis`)

## Mulai

```sh
pnpm install
cp .env.example .env              # isi DATABASE_URL dengan user Postgres lokal
createdb fkdm_v2
pnpm db:migrate                   # memasang ekstensi PostGIS, ltree, pg_trgm, citext
pnpm dev                          # api :4000, worker, web :3000, Expo
```

Halaman web dan layar mobile saat ini hanya memanggil `ping` di API untuk memastikan semua bagian tersambung.

Untuk HP fisik, isi `EXPO_PUBLIC_API_URL` di `apps/mobile/.env` dengan IP LAN komputer (mis. `http://192.168.1.10:4000`).

## Perintah

| Perintah | Fungsi |
|---|---|
| `pnpm dev` | Jalankan semua app |
| `pnpm build` | Build api, worker, web |
| `pnpm typecheck` | Cek tipe semua paket |
| `pnpm check` / `pnpm format` | Lint + format (Biome) |
| `pnpm test` | Vitest |
| `pnpm db:generate` | Buat migrasi dari perubahan skema |
| `pnpm db:migrate` | Jalankan migrasi |
| `pnpm db:studio` | Drizzle Studio |
| `pnpm --filter @fkdm/mobile doctor` | Cek kesehatan proyek Expo |
