#!/usr/bin/env bash
# Deploy FKDM v2 to the server (no Docker). Run from the repo on your machine:
#
#   ./deploy/deploy.sh              deploy the current commit (HEAD)
#   ./deploy/deploy.sh <commit>     deploy another commit or tag
#
# Only committed files are sent (git archive): .env, storage and local files never leave this
# machine. On the server: install, database migrations, build, pm2 restart, health check.
# Settings (override with environment variables):
#   FKDM_HOST  ssh target, e.g. root@<server> (required; or put it in deploy/.env.deploy)
#   FKDM_DIR   app folder on server  (default /var/www/_otherproject/fkdm-v2)
#   FKDM_URL   public URL to check   (default https://v2.fkdmjakarta.id)
set -euo pipefail

# Server details stay out of the (public) repository: deploy/.env.deploy is git-ignored.
[ -f "$(dirname "$0")/.env.deploy" ] && . "$(dirname "$0")/.env.deploy"
HOST="${FKDM_HOST:?Set FKDM_HOST (e.g. in deploy/.env.deploy)}"
DIR="${FKDM_DIR:-/var/www/_otherproject/fkdm-v2}"
URL="${FKDM_URL:-https://v2.fkdmjakarta.id}"
REF="${1:-HEAD}"

cd "$(dirname "$0")/.."
REV=$(git rev-parse --short "$REF")
[ -n "$(git status --porcelain --untracked-files=no)" ] &&
  echo "Catatan: ada perubahan yang belum di-commit; yang dikirim hanya commit $REV."

echo "› Mengirim $REV ke $HOST:$DIR"
git archive --format=tar "$REV" apps packages package.json pnpm-lock.yaml pnpm-workspace.yaml \
  turbo.json tsconfig.base.json deploy |
  ssh "$HOST" "rm -rf /tmp/fkdm-v2-release && mkdir -p /tmp/fkdm-v2-release && tar -x -C /tmp/fkdm-v2-release"

ssh "$HOST" bash -s -- "$DIR" "$REV" <<'REMOTE'
set -euo pipefail
DIR="$1"; REV="$2"
cd "$DIR"
[ -f .env ] || { echo "✗ $DIR/.env tidak ada"; exit 1; }
PNPM="npx -y pnpm@12.26.0"
F="--filter @fkdm/api... --filter @fkdm/worker... --filter @fkdm/web... --filter @fkdm/db..."

echo "› Backup database sebelum migrasi"
bash /tmp/fkdm-v2-release/deploy/backup.sh --db-only

# Source folders are replaced whole, so files deleted or moved in the repo do not linger (a
# leftover page breaks the build). Only folders that come with the release are touched.
R=/tmp/fkdm-v2-release
for d in apps/*/src apps/*/public apps/*/scripts packages/*/src packages/db/drizzle; do
  [ -d "$R/$d" ] && rm -rf "$d"
done
cp -a $R/. .
echo "› Memasang paket"
$PNPM install --frozen-lockfile $F >/tmp/fkdm-v2-install.log 2>&1 || { tail -20 /tmp/fkdm-v2-install.log; exit 1; }
set -a; . ./.env; set +a
echo "› Migrasi database"
( cd packages/db && npx drizzle-kit migrate >/tmp/fkdm-v2-migrate.log 2>&1 ) || { grep -v "postgres://" /tmp/fkdm-v2-migrate.log | tail -20; exit 1; }
echo "› Build api, worker, web"
( cd apps/api && $PNPM run build >/dev/null )
( cd apps/worker && $PNPM run build >/dev/null )
( cd apps/web && NODE_OPTIONS=--max-old-space-size=3072 $PNPM run build >/tmp/fkdm-v2-build.log 2>&1 ) || { tail -30 /tmp/fkdm-v2-build.log; exit 1; }
echo "$REV" > REVISION
echo "› Restart pm2"
pm2 restart fkdm-v2-api-4610 fkdm-v2-worker fkdm-v2-web-4611 >/dev/null
rm -rf /tmp/fkdm-v2-release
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
