#!/bin/bash
# اسکریپت چک سلامت سرویس
# می‌توانید این را به cron اضافه کنید: */5 * * * * /path/to/healthcheck.sh

BACKEND_URL="http://localhost/api/health"
LOG_FILE="/var/log/bridge-health.log"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

check_service() {
  local name=$1
  local url=$2
  local response=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$url")
  if [ "$response" = "200" ]; then
    echo "[$TIMESTAMP] ✅ $name: OK"
  else
    echo "[$TIMESTAMP] ❌ $name: FAILED (HTTP $response)"
    # اینجا می‌توانید اعلان ارسال کنید (ایمیل، تلگرام و...)
  fi
}

check_service "Backend API" "$BACKEND_URL"
check_db() {
  local result=$(docker exec bridge_postgres pg_isready -U bridge_user -d bridge_chat 2>&1)
  if echo "$result" | grep -q "accepting connections"; then
    echo "[$TIMESTAMP] ✅ PostgreSQL: OK"
  else
    echo "[$TIMESTAMP] ❌ PostgreSQL: FAILED"
  fi
}
check_db

