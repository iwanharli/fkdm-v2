#!/usr/bin/env bash
# FKDM v2 — one command to set up and run the project locally (no Docker).
#
#   ./run.sh               set up if needed, then run api + worker + web
#   ./run.sh web           run the website only (http://localhost:3000)
#   ./run.sh api           run the API only (http://localhost:4000)
#   ./run.sh mobile        run the Expo app (scan the QR code with Expo Go)
#   ./run.sh setup         install packages, create the database, migrate and seed
#   ./run.sh check         lint, typecheck and tests
#   ./run.sh migrate-v1    copy v1 data into v2 (add --dry-run to test without saving)
#   ./run.sh demo          create/reset demo accounts (admin / relawan, password demo1234)
#   ./run.sh help          show this help
set -euo pipefail

cd "$(dirname "$0")"

PNPM_VERSION="12.26.0"
DB_NAME="fkdm_v2"
PG_BIN="/Applications/Postgres.app/Contents/Versions/latest/bin"

bold() { printf "\033[1m%s\033[0m\n" "$*"; }
info() { printf "\033[36m›\033[0m %s\n" "$*"; }
fail() { printf "\033[31m✗ %s\033[0m\n" "$*" >&2; exit 1; }

pnpm_cmd() {
  if command -v pnpm >/dev/null 2>&1; then
    pnpm "$@"
  else
    npx -y "pnpm@${PNPM_VERSION}" "$@"
  fi
}

check_node() {
  command -v node >/dev/null 2>&1 || fail "Node.js belum terpasang. Pasang Node 22 (lihat .nvmrc)."
  local major
  major=$(node -p 'process.versions.node.split(".")[0]')
  [ "$major" -ge 22 ] || fail "Butuh Node 22 atau lebih baru (sekarang $(node -v))."
}

ensure_env() {
  if [ ! -f .env ]; then
    info "Membuat .env dari .env.example"
    cp .env.example .env
    sed -i '' "s#postgres://USER@#postgres://$(whoami)@#g" .env
    local secret
    secret=$(openssl rand -base64 32 | tr -d '/+=')
    sed -i '' "s#^BETTER_AUTH_SECRET=\$#BETTER_AUTH_SECRET=${secret}#" .env
  fi
}

ensure_postgres() {
  [ -x "$PG_BIN/psql" ] || PG_BIN="$(dirname "$(command -v psql 2>/dev/null || echo /usr/bin/psql)")"
  [ -x "$PG_BIN/pg_isready" ] || fail "PostgreSQL tidak ditemukan. Pasang Postgres.app (PostgreSQL 18 + PostGIS)."
  if ! "$PG_BIN/pg_isready" -q; then
    info "Menyalakan Postgres.app"
    open -a Postgres || true
    for _ in $(seq 1 30); do "$PG_BIN/pg_isready" -q && break; sleep 1; done
    "$PG_BIN/pg_isready" -q || fail "PostgreSQL belum berjalan. Buka Postgres.app lalu klik Start."
  fi
  if ! "$PG_BIN/psql" -d postgres -XAtc "select 1 from pg_database where datname='${DB_NAME}'" | grep -q 1; then
    info "Membuat database ${DB_NAME}"
    "$PG_BIN/createdb" "$DB_NAME"
  fi
}

ensure_redis() {
  if command -v redis-cli >/dev/null 2>&1 && redis-cli ping >/dev/null 2>&1; then return; fi
  if command -v brew >/dev/null 2>&1 && brew list redis >/dev/null 2>&1; then
    info "Menyalakan Redis (brew services)"
    brew services start redis >/dev/null
    for _ in $(seq 1 10); do redis-cli ping >/dev/null 2>&1 && return; sleep 1; done
  fi
  fail "Redis belum berjalan. Pasang dan nyalakan: brew install redis && brew services start redis"
}

setup() {
  bold "Menyiapkan FKDM v2"
  check_node
  ensure_env
  info "Memasang paket"
  pnpm_cmd install
  ensure_postgres
  info "Menjalankan migrasi database"
  pnpm_cmd db:migrate
  info "Mengisi data wilayah dan kategori"
  pnpm_cmd db:seed
  bold "Siap."
}

needs_setup() {
  [ ! -d node_modules ] || [ ! -f .env ]
}

run_dev() {
  local filters=("$@")
  check_node
  needs_setup && setup
  ensure_postgres
  ensure_redis
  local args=()
  for f in "${filters[@]}"; do args+=(--filter="$f"); done
  pnpm_cmd exec turbo run dev "${args[@]}"
}

case "${1:-dev}" in
  dev)
    bold "Web http://localhost:3000 · API http://localhost:4000 (Ctrl+C untuk berhenti)"
    run_dev @fkdm/api @fkdm/worker @fkdm/web
    ;;
  web) run_dev @fkdm/web ;;
  api) run_dev @fkdm/api ;;
  mobile)
    check_node
    needs_setup && setup
    cd apps/mobile && pnpm_cmd exec expo start
    ;;
  setup) setup ;;
  check)
    check_node
    pnpm_cmd check
    pnpm_cmd typecheck
    pnpm_cmd test
    ;;
  migrate-v1)
    check_node
    ensure_postgres
    shift
    needs_setup && setup
    cd tools/migrate-v1 && node --env-file=../../.env src/index.ts "$@"
    ;;
  demo)
    check_node
    needs_setup && setup
    ensure_postgres
    cd apps/api && node --env-file=../../.env --import tsx src/seed-demo.ts
    ;;
  help | -h | --help) sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//' ;;
  *) fail "Perintah tidak dikenal: $1 (lihat ./run.sh help)" ;;
esac
