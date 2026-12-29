#!/bin/sh
set -eu

# Automated PostgreSQL daily backup script with gzip compression and retention cleanup.
BACKUP_DIR="${BACKUP_DIR:-/backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
INTERVAL_SECONDS="${BACKUP_INTERVAL_SECONDS:-86400}"
PGHOST="${PGHOST:-postgres}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-postgres}"
PGDATABASE="${PGDATABASE:-elearning}"

mkdir -p "$BACKUP_DIR"

run_backup() {
  TS="$(date -u +%Y%m%d_%H%M%S)"
  OUT_FILE="$BACKUP_DIR/${PGDATABASE}_${TS}.sql.gz"
  TMP_FILE="${OUT_FILE}.tmp"

  echo "[backup] Starting pg_dump for ${PGDATABASE} at ${TS}..."
  if pg_dump -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" --no-owner --no-acl | gzip -9 > "$TMP_FILE"; then
    if [ -s "$TMP_FILE" ]; then
      mv "$TMP_FILE" "$OUT_FILE"
      SIZE="$(wc -c < "$OUT_FILE" | tr -d ' ')"
      echo "[backup] Saved ${OUT_FILE} (${SIZE} bytes)"
    else
      rm -f "$TMP_FILE"
      echo "[backup] ERROR: backup file was empty" >&2
      return 1
    fi
  else
    rm -f "$TMP_FILE"
    echo "[backup] ERROR: pg_dump failed" >&2
    return 1
  fi

  # Remove backups older than RETENTION_DAYS
  find "$BACKUP_DIR" -type f -name "${PGDATABASE}_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
}

if [ "${1:-}" = "--once" ]; then
  run_backup
  exit 0
fi

while true; do
  run_backup || true
  sleep "$INTERVAL_SECONDS"
done
