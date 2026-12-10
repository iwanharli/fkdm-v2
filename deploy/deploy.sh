#!/usr/bin/env bash
# Deploy FKDM v2 to the server (no Docker). Run from the repo on your machine:
#
#   ./deploy/deploy.sh              deploy the current commit (HEAD)
#   ./deploy/deploy.sh <commit>     deploy another commit or tag
#
# Only committed files are sent (git archive): .env, storage and local files never leave this
# machine. Zero downtime (blue/green): each deploy is built in its own folder
# <FKDM_DIR>/releases/<rev>-<time> while the running version keeps serving, started on the
# idle port pair (api 4610/web 4611 or api 4620/web 4621), checked, and only then does nginx
# switch its upstreams (reload is graceful) and the old processes stop. A failed build or
# health check leaves the running version untouched. Shared: <FKDM_DIR>/.env, STORAGE_DIR.
#
# Built on this machine by default (FKDM_BUILD=local): the commit is unpacked into a clean temp
# folder, built here with the server's public NEXT_PUBLIC_* values, and only the built output
# (api/worker dist, web .next and public/vendor) goes up; the shared server then only installs
# packages. FKDM_BUILD=server builds on the server as before (slow, memory-capped).
# Settings (override with environment variables):
#   FKDM_HOST  ssh target, e.g. root@<server> (required; or put it in deploy/.env.deploy)
#   FKDM_DIR   app folder on server  (default /var/www/_otherproject/fkdm-v2)
#   FKDM_URL   public URL to check   (default https://v2.fkdmjakarta.id)
#   FKDM_BUILD local (default) or server; FKDM_BUILD_ONLY=1 builds here and stops
set -euo pipefail

# Server details stay out of the (public) repository: deploy/.env.deploy is git-ignored.
[ -f "$(dirname "$0")/.env.deploy" ] && . "$(dirname "$0")/.env.deploy"
HOST="${FKDM_HOST:?Set FKDM_HOST (e.g. in deploy/.env.deploy)}"
DIR="${FKDM_DIR:-/var/www/_otherproject/fkdm-v2}"
URL="${FKDM_URL:-https://v2.fkdmjakarta.id}"
REF="${1:-HEAD}"
BUILD="${FKDM_BUILD:-local}"
PNPM_LOCAL="npx -y pnpm@12.26.0"
FILTERS="--filter @fkdm/api... --filter @fkdm/worker... --filter @fkdm/web... --filter @fkdm/db..."

cd "$(dirname "$0")/.."
REV=$(git rev-parse --short "$REF")
NAME="$REV-$(date +%Y%m%d%H%M%S)"
[ -n "$(git status --porcelain --untracked-files=no)" ] &&
  echo "Catatan: ada perubahan yang belum di-commit; yang dikirim hanya commit $REV."

ARTIFACTS=""
if [ "$BUILD" = local ]; then
  B=$(mktemp -d "${TMPDIR:-/tmp}/fkdm-v2-build.XXXXXX")
  trap 'rm -rf "$B"' EXIT
  echo "› Build $REV di mesin ini ($B)"
  git archive --format=tar "$REV" apps packages package.json pnpm-lock.yaml pnpm-workspace.yaml \
    turbo.json tsconfig.base.json | tar -x -C "$B"
  # The web build bakes in the public settings: take the server's (values never printed).
  ssh "$HOST" "grep -E '^NEXT_PUBLIC_' '$DIR/.env'" >"$B/.env" ||
    { echo "✗ Tidak bisa membaca NEXT_PUBLIC_* dari server"; exit 1; }
  ( cd "$B" && $PNPM_LOCAL install --frozen-lockfile $FILTERS >"$B/install.log" 2>&1 ) ||
    { tail -20 "$B/install.log"; echo "✗ Install lokal gagal"; exit 1; }
  ( cd "$B/apps/api" && $PNPM_LOCAL run build >/dev/null ) || { echo "✗ Build api gagal"; exit 1; }
  ( cd "$B/apps/worker" && $PNPM_LOCAL run build >/dev/null ) || { echo "✗ Build worker gagal"; exit 1; }
  ( cd "$B/apps/web" && NODE_ENV=production $PNPM_LOCAL run build >"$B/web.log" 2>&1 ) ||
    { tail -30 "$B/web.log"; echo "✗ Build web gagal"; exit 1; }
  ARTIFACTS="$B/artifacts.tgz"
  # No macOS metadata in the archive (GNU tar on the server warns about every file otherwise).
  COPYFILE_DISABLE=1 tar --no-xattrs -czf "$ARTIFACTS" -C "$B" --exclude "apps/web/.next/cache" \
    apps/api/dist apps/worker/dist apps/web/.next apps/web/public/vendor
  echo "  hasil build $(du -h "$ARTIFACTS" | cut -f1)"
  # FKDM_BUILD_ONLY=1: check that the build works, send nothing.
  [ "${FKDM_BUILD_ONLY:-}" = 1 ] && { echo "✓ Build $REV berhasil (tidak dikirim)"; exit 0; }
fi

echo "› Mengirim $REV ke $HOST:$DIR/releases/$NAME"
git archive --format=tar "$REV" apps packages package.json pnpm-lock.yaml pnpm-workspace.yaml \
  turbo.json tsconfig.base.json deploy |
  ssh "$HOST" "mkdir -p '$DIR/releases/$NAME' && tar -x -C '$DIR/releases/$NAME'"
[ -n "$ARTIFACTS" ] && ssh "$HOST" "cat > '$DIR/releases/$NAME/.artifacts.tgz'" <"$ARTIFACTS"

ssh "$HOST" bash -s -- "$DIR" "$REV" "$NAME" "$BUILD" <<'REMOTE'
set -euo pipefail
DIR="$1"; REV="$2"; NAME="$3"; BUILD="$4"
REL="$DIR/releases/$NAME"
[ -f "$DIR/.env" ] || { echo "✗ $DIR/.env tidak ada"; exit 1; }
PNPM="npx -y pnpm@12.26.0"
F="--filter @fkdm/api... --filter @fkdm/worker... --filter @fkdm/web... --filter @fkdm/db..."
fail() { echo "✗ $1. Versi yang berjalan tidak diubah."; rm -rf "$REL"; exit 1; }

# The nginx file holding the upstreams tells which port pair is live.
UP=$(grep -l "upstream fkdm_v2_api" /etc/nginx/sites-available/* | head -1)
LIVE=$(grep -oP 'upstream fkdm_v2_api \{ server 127\.0\.0\.1:\K[0-9]+' "$UP")
if [ "$LIVE" = 4610 ]; then AP=4620; WP=4621; else AP=4610; WP=4611; fi
OLD_AP=$LIVE; OLD_WP=$((LIVE + 1))

cd "$REL"
ln -s ../../.env .env
cp deploy/backup.sh "$DIR/deploy/backup.sh"  # the daily cron runs this copy
echo "$REV" > REVISION
# Reuse the previous web build cache so the fresh folder does not build from scratch.
[ "$BUILD" = server ] && [ -d "$DIR/current/apps/web/.next/cache" ] && mkdir -p apps/web/.next && cp -a "$DIR/current/apps/web/.next/cache" apps/web/.next/

# The server is shared (one PostgreSQL for many sites). On 2026-12-10 a build here ran it out of
# memory and the kernel killed PostgreSQL. So: build only with enough free memory, at low
# priority, inside a memory-capped cgroup: if the build outgrows it, the build is killed, not
# someone else's database.
# Turbopack's native side uses memory outside the Node heap (a 4.5 GB cap killed it), so the cap
# is 8 GB, slowed down from 6 GB. The build is also marked first in line for the kernel's OOM
# killer (choom 1000, inherited by every child): if the whole server runs short, the build dies,
# never PostgreSQL (score 0).
# Built elsewhere: the server only installs packages, which needs far less.
NEED_MB=$([ "$BUILD" = local ] && echo 1500 || echo 4000)
AVAIL_MB=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
[ "$AVAIL_MB" -ge "$NEED_MB" ] || fail "Memori bebas server ${AVAIL_MB} MB, perlu ${NEED_MB} MB untuk build. Coba lagi nanti"
CAP="systemd-run --scope --quiet -p MemoryHigh=6G -p MemoryMax=8G -p MemorySwapMax=0 choom -n 1000 -- nice -n 15 ionice -c3"
echo "› Memasang paket"
$CAP $PNPM install --frozen-lockfile $F >/tmp/fkdm-v2-install.log 2>&1 || { tail -20 /tmp/fkdm-v2-install.log; fail "Install gagal"; }
if [ "$BUILD" = local ]; then
  echo "› Memasang hasil build dari laptop"
  tar -xzf .artifacts.tgz && rm -f .artifacts.tgz || fail "Hasil build rusak"
else
  echo "› Build api, worker, web (memori dibatasi 8 GB)"
  ( cd apps/api && $CAP $PNPM run build >/dev/null ) || fail "Build api gagal"
  ( cd apps/worker && $CAP $PNPM run build >/dev/null ) || fail "Build worker gagal"
  ( cd apps/web && NODE_OPTIONS=--max-old-space-size=3072 $CAP $PNPM run build >/tmp/fkdm-v2-build.log 2>&1 ) || { tail -30 /tmp/fkdm-v2-build.log; fail "Build web gagal (bila 'Killed': batas memori tercapai)"; }
fi

# Migrations stay additive (the old version keeps running on the same database until the switch).
echo "› Backup database lalu migrasi"
bash deploy/backup.sh --db-only || fail "Backup database gagal"
( cd packages/db && npx drizzle-kit migrate >/tmp/fkdm-v2-migrate.log 2>&1 ) || { grep -v "postgres://" /tmp/fkdm-v2-migrate.log | tail -20; fail "Migrasi gagal"; }

# .env is read by node itself (--env-file) and next.config, so it never sits frozen in pm2's env;
# API_PORT set here wins over the file.
cat > ecosystem.config.cjs <<EOF
const rel = "$REL";
module.exports = { apps: [
  { name: "fkdm-v2-api-$AP", cwd: rel + "/apps/api", script: "dist/index.mjs", node_args: "--env-file=../../.env",
    env: { NODE_ENV: "production", API_PORT: "$AP" }, max_memory_restart: "700M" },
  { name: "fkdm-v2-web-$WP", cwd: rel + "/apps/web", script: "node_modules/next/dist/bin/next",
    args: "start -p $WP -H 127.0.0.1", env: { NODE_ENV: "production" }, max_memory_restart: "700M" },
  { name: "fkdm-v2-worker", cwd: rel + "/apps/worker", script: "dist/index.mjs", node_args: "--env-file=../../.env",
    env: { NODE_ENV: "production" }, max_memory_restart: "400M" },
] };
EOF

echo "› Menyalakan versi baru di port $AP/$WP"
pm2 delete "fkdm-v2-api-$AP" "fkdm-v2-web-$WP" >/dev/null 2>&1 || true
pm2 start ecosystem.config.cjs --only "fkdm-v2-api-$AP" >/dev/null
pm2 start ecosystem.config.cjs --only "fkdm-v2-web-$WP" >/dev/null
ok=
for i in $(seq 1 45); do
  api=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$AP/health" || true)
  web=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$WP/login" || true)
  [ "$api" = 200 ] && [ "$web" = 200 ] && { ok=1; break; }
  sleep 2
done
if [ -z "$ok" ]; then
  pm2 logs "fkdm-v2-api-$AP" --nostream --lines 15 2>&1 | tail -15
  pm2 delete "fkdm-v2-api-$AP" "fkdm-v2-web-$WP" >/dev/null 2>&1 || true
  fail "Versi baru tidak sehat (api $api, web $web)"
fi

echo "› Mengalihkan nginx ke port $AP/$WP"
cp -p "$UP" "/tmp/fkdm-v2-upstream.bak"
sed -i -E "s/(upstream fkdm_v2_api \{ server 127\.0\.0\.1:)[0-9]+/\1$AP/; s/(upstream fkdm_v2_web \{ server 127\.0\.0\.1:)[0-9]+/\1$WP/" "$UP"
if ! nginx -t >/dev/null 2>&1; then
  cp -p /tmp/fkdm-v2-upstream.bak "$UP"
  pm2 delete "fkdm-v2-api-$AP" "fkdm-v2-web-$WP" >/dev/null 2>&1 || true
  fail "Konfigurasi nginx tidak valid"
fi
systemctl reload nginx
ln -sfn "releases/$NAME" "$DIR/current.tmp" && mv -T "$DIR/current.tmp" "$DIR/current"

# Old nginx workers finish their open requests first, then the old version stops.
sleep 10
pm2 delete "fkdm-v2-api-$OLD_AP" "fkdm-v2-web-$OLD_WP" fkdm-v2-worker >/dev/null 2>&1 || true
pm2 start ecosystem.config.cjs --only fkdm-v2-worker >/dev/null
pm2 save >/dev/null

# Keep the live release plus the two before it (for a look back; rollback = deploy the old commit).
ls -1dt "$DIR"/releases/*/ | tail -n +4 | xargs -r rm -rf
REMOTE

echo "› Cek kesehatan $URL"
for i in $(seq 1 30); do
  api=$(curl -s -o /dev/null -w '%{http_code}' "$URL/health" || true)
  web=$(curl -s -o /dev/null -w '%{http_code}' "$URL/" || true)
  [ "$api" = 200 ] && [ "$web" = 200 ] && { echo "✓ $REV aktif di $URL"; exit 0; }
  sleep 2
done
echo "✗ Health check gagal (api $api, web $web). Lihat: ssh $HOST pm2 logs fkdm-v2-api-4610"
exit 1
