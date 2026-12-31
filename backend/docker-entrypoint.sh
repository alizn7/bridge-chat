#!/bin/sh
set -e

# The uploads volume from version 1 belongs to root. Hand it over once, then run
# everything as the unprivileged "node" user.
if [ "$(id -u)" = "0" ]; then
  mkdir -p /app/uploads
  chown -R node:node /app/uploads
  exec su node -s /bin/sh -c 'exec sh /app/docker-entrypoint.sh'
fi

node dist/utils/migrate.js
node dist/utils/seed.js
exec node dist/server.js
