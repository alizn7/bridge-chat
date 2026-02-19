#!/bin/bash
# بکاپ خودکار دیتابیس
BACKUP_DIR="/opt/bridge-backups"
TIMESTAMP=$(date '+%Y%m%d_%H%M%S')
mkdir -p "$BACKUP_DIR"

echo "🔄 در حال گرفتن بکاپ..."
docker exec bridge_postgres pg_dump -U bridge_user bridge_chat | \
  gzip > "$BACKUP_DIR/bridge_$TIMESTAMP.sql.gz"

# نگه داشتن فقط ۷ روز آخر
find "$BACKUP_DIR" -name "*.sql.gz" -mtime +7 -delete

echo "✅ بکاپ ذخیره شد: $BACKUP_DIR/bridge_$TIMESTAMP.sql.gz"
# Crontab: 0 3 * * * /path/to/backup.sh >> /var/log/bridge-backup.log 2>&1
