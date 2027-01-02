#!/usr/bin/env bash
set -euo pipefail
step=setup
trap 'if [[ "${GITHUB_ACTIONS:-}" == true ]]; then echo "::error title=Staging failure::$step failed at line $LINENO"; fi' ERR
cd "$(dirname "$0")"
export PGHOST=127.0.0.1 PGDATABASE=febspace_stage
: "${PGPORT:?}" "${PGUSER:?}" "${PGPASSWORD:?}" "${REDIS_PORT:?}" "${CHROME_PATH:?}"
export DB_USER="$PGUSER" DB_PASSWORD="$PGPASSWORD" REDIS_HOST=127.0.0.1
export SPRING_DATASOURCE_URL="jdbc:postgresql://127.0.0.1:$PGPORT/febspace_stage?sslmode=disable"
export SERVER_PORT=18096 SERVER_ADDRESS=127.0.0.1 FEBSPACE_API_URL=http://127.0.0.1:18096
export FEBSPACE_SERVICE_KEY="$(openssl rand -hex 32)" JWT_SECRET="$(openssl rand -hex 32)"
export GOOGLE_CLIENT_ID=qa GOOGLE_CLIENT_SECRET=qa GITHUB_CLIENT_ID=qa GITHUB_CLIENT_SECRET=qa
export FEBSPACE_ORDER_CLEANUP_ENABLED=false RESEND_API_KEY='' MAIL_HOST='' REDIS_PASSWORD='' REDIS_SSL_ENABLED=false
export NEXT_TELEMETRY_DISABLED=1
web=${WEB_DIR:-../frontend}
jar=$(realpath "${BACKEND_JAR:-../backend/build/libs/FebSpace-0.0.1-SNAPSHOT.jar}")
work=$(mktemp -d)
cleanup() {
  if [[ -n "${webpid:-}" ]]; then kill "$webpid" || true; fi
  if [[ -n "${backpid:-}" ]]; then kill "$backpid" || true; fi
  wait || true
}
trap cleanup EXIT
echo "Staging logs: $work"
(cd "$work" && exec java -Xmx340m -jar "$jar") >"$work/api.log" 2>&1 &
backpid=$!
for i in {1..120}; do
  if curl -fsS -H "X-FebSpace-Key: $FEBSPACE_SERVICE_KEY" "$FEBSPACE_API_URL/api/v1/auth/mail-status" >/dev/null 2>&1; then break; fi
  kill -0 "$backpid" || { tail -n 25 "$work/api.log"; exit 1; }
  sleep 1
done
step=fixtures
psql -X -v ON_ERROR_STOP=1 -1 -f fixtures.sql
step=restore
bash restore.sh
(cd "$web" && exec node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3096) >"$work/web.log" 2>&1 &
webpid=$!
for i in {1..30}; do
  if curl -fsS http://127.0.0.1:3096/robots.txt >/dev/null 2>&1; then break; fi
  kill -0 "$webpid" || { tail -n 20 "$work/web.log"; exit 1; }
  sleep 1
done
step=playwright
npm run e2e
step=load
npm run load
unset LOCALAPPDATA
step=lighthouse
npm run lhci
