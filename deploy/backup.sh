#!/usr/bin/env bash
# Daily backup of FKDM v2 on the server: database dump, attachment snapshot, .env copy.
#
#   backup.sh             full backup (cron: /etc/cron.d/fkdm-v2-backup, 02.30 WIB)
#   backup.sh --db-only   database only (deploy.sh runs this before migrations)
#
# Attachments are snapshotted with rsync --link-dest: unchanged files are hard links to the
# previous snapshot, so each day only costs the new files. Keeps 14 daily database dumps and
# 7 attachment snapshots. Backups live on the same server: also copy them off-site.
#
# Restore (stop the app first: pm2 stop fkdm-v2-api-4610 fkdm-v2-worker fkdm-v2-web-4611):
#   database   sudo -u postgres dropdb <db> && sudo -u postgres createdb -O fkdm_v2 <db>
#              sudo -u postgres pg_restore -d <db> --no-owner < /var/backups/fkdm-v2/db/<file>.dump
#              (the dump is readable by root only, so feed it on stdin as above)
#   files      rsync -a --delete /var/backups/fkdm-v2/files/<stamp>/ <STORAGE_DIR>/
#   .env       cp /var/backups/fkdm-v2/env/env-<stamp> <app>/.env
set -euo pipefail

APP="${FKDM_DIR:-/var/www/_otherproject/fkdm-v2}"
ROOT="${FKDM_BACKUP_DIR:-/var/backups/fkdm-v2}"
KEEP_DB=14
KEEP_FILES=7
STAMP=$(date +%Y%m%d-%H%M)

umask 077
mkdir -p "$ROOT/db" "$ROOT/files" "$ROOT/env"
chmod 700 "$ROOT"
DATABASE_URL=$(grep -E '^DATABASE_URL=' "$APP/.env" | cut -d= -f2-)
STORAGE_DIR=$(grep -E '^STORAGE_DIR=' "$APP/.env" | cut -d= -f2-)
DB="${DATABASE_URL##*/}"
DB="${DB%%\?*}"

# Database: custom format (pg_restore can restore one table if needed); written then renamed
# so a half-written dump never looks like a good one.
sudo -u postgres pg_dump -Fc "$DB" > "$ROOT/db/$DB-$STAMP.dump.part"
mv "$ROOT/db/$DB-$STAMP.dump.part" "$ROOT/db/$DB-$STAMP.dump"
echo "db: $ROOT/db/$DB-$STAMP.dump ($(du -h "$ROOT/db/$DB-$STAMP.dump" | cut -f1))"
ls -1t "$ROOT/db/"*.dump | tail -n +$((KEEP_DB + 1)) | xargs -r rm -f

[ "${1:-}" = "--db-only" ] && exit 0

cp "$APP/.env" "$ROOT/env/env-$STAMP"
ls -1t "$ROOT/env/"env-* | tail -n +$((KEEP_DB + 1)) | xargs -r rm -f

if [ -d "$STORAGE_DIR" ]; then
  # Finished snapshots only; a *.part folder is a run that did not complete.
  snapshots() { ls -1d "$ROOT/files/"*/ 2>/dev/null | grep -v '\.part/$' | sort || true; }
  rm -rf "$ROOT/files/"*.part
  PREV=$(snapshots | tail -1)
  rsync -a --delete ${PREV:+--link-dest="$PREV"} "$STORAGE_DIR/" "$ROOT/files/$STAMP.part/"
  mv "$ROOT/files/$STAMP.part" "$ROOT/files/$STAMP"
  echo "files: $ROOT/files/$STAMP ($(find "$ROOT/files/$STAMP" -type f | wc -l) file)"
  snapshots | head -n -"$KEEP_FILES" | xargs -r rm -rf
fi
