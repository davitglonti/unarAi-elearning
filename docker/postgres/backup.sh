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
      if [ -n "${BACKUP_ENCRYPT_PASSPHRASE:-}" ] && command -v openssl >/dev/null 2>&1; then
        ENC_FILE="${OUT_FILE}.enc"
        if openssl enc -aes-256-cbc -pbkdf2 -salt -in "$TMP_FILE" -out "${ENC_FILE}.tmp" -pass env:BACKUP_ENCRYPT_PASSPHRASE; then
          rm -f "$TMP_FILE"
          mv "${ENC_FILE}.tmp" "$ENC_FILE"
          SIZE="$(wc -c < "$ENC_FILE" | tr -d ' ')"
          echo "[backup] Saved encrypted ${ENC_FILE} (${SIZE} bytes)"
        else
          rm -f "$TMP_FILE" "${ENC_FILE}.tmp"
          echo "[backup] ERROR: backup encryption failed" >&2
          return 1
        fi
      else
        mv "$TMP_FILE" "$OUT_FILE"
        SIZE="$(wc -c < "$OUT_FILE" | tr -d ' ')"
        echo "[backup] Saved ${OUT_FILE} (${SIZE} bytes)"
      fi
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

  # Remove backups older than RETENTION_DAYS (both plain and encrypted)
  find "$BACKUP_DIR" -type f \( -name "${PGDATABASE}_*.sql.gz" -o -name "${PGDATABASE}_*.sql.gz.enc" \) -mtime +"$RETENTION_DAYS" -delete
}

if [ "${1:-}" = "--once" ]; then
  run_backup
  exit 0
fi

while true; do
  run_backup || true
  sleep "$INTERVAL_SECONDS"
done
