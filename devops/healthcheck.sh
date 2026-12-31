#!/bin/bash
# Exits with 1 when something is down, so cron or a monitor can react to it.
BASE_URL="${BASE_URL:-http://localhost}"
failed=0

check() {
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$2")
  if [ "$code" = "200" ]; then
    echo "$(date '+%F %T') OK      $1"
  else
    echo "$(date '+%F %T') FAILED  $1 (HTTP $code)"
    failed=1
  fi
}

check "nginx"              "$BASE_URL/healthz"
check "frontend"           "$BASE_URL/"
check "backend + database" "$BASE_URL/api/ready"
exit $failed
