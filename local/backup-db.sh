#!/bin/zsh
# Nightly database backup. Dumps MySQL to local/backups (or $VIDEO_BACKUP_DIR),
# keeps the newest 14 dumps. Video files live in $VIDEO_DATA_DIR/minio and are
# not copied here.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
set -a; source "$ROOT/.env"; set +a
DEST="${VIDEO_BACKUP_DIR:-$ROOT/local/backups}"
mkdir -p "$DEST"
STAMP=$(date +%Y%m%d-%H%M%S)
OUT="$DEST/cap-$STAMP.sql.gz"
DOCKER=${DOCKER:-/opt/homebrew/bin/docker}
if ! "$DOCKER" exec video-mysql mysqldump -ucap -plocal-db-pwd --single-transaction --routines --no-tablespaces cap 2>/dev/null | gzip > "$OUT.tmp"; then
	rm -f "$OUT.tmp"; echo "backup failed" >&2; exit 1
fi
if [ "$(gzip -dc "$OUT.tmp" | head -c 100 | wc -c)" -lt 50 ]; then
	rm -f "$OUT.tmp"; echo "backup empty" >&2; exit 1
fi
mv "$OUT.tmp" "$OUT"
ls -1t "$DEST"/cap-*.sql.gz | tail -n +15 | xargs -r rm -f
echo "$OUT"
