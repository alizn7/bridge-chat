#!/bin/bash
# Backs up the database and the uploaded files. Cron example:
#   0 3 * * * /path/to/devops/backup.sh >> /var/log/bridge-backup.log 2>&1
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/opt/bridge-backups}"
KEEP_DAYS="${KEEP_DAYS:-7}"
STAMP=$(date '+%Y%m%d_%H%M%S')
mkdir -p "$BACKUP_DIR"

DB_FILE="$BACKUP_DIR/bridge_$STAMP.sql.gz"
FILES_FILE="$BACKUP_DIR/uploads_$STAMP.tar.gz"

docker exec bridge_postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$DB_FILE.part"
mv "$DB_FILE.part" "$DB_FILE"

docker exec bridge_backend tar -C /app -czf - uploads > "$FILES_FILE.part"
mv "$FILES_FILE.part" "$FILES_FILE"

find "$BACKUP_DIR" \( -name 'bridge_*.sql.gz' -o -name 'uploads_*.tar.gz' -o -name '*.part' \) -mtime +"$KEEP_DAYS" -delete
echo "[$STAMP] Saved $DB_FILE and $FILES_FILE"
