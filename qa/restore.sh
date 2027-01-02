#!/usr/bin/env bash
set -euo pipefail
# Local fixture DBs only. A restore must never overwrite a live database.
[[ "$PGHOST" == 127.0.0.1 && "$PGDATABASE" == febspace_stage ]]
umask 077
archive=$(mktemp)
trap 'rm -f "$archive"' EXIT
pg_dump --no-owner --no-privileges -Fc -f "$archive"
pg_restore --list "$archive" >/dev/null
target="febspace_restore_${RANDOM}_$$"
createdb "$target"
trap 'rm -f "$archive"; dropdb "$target"' EXIT
pg_restore --exit-on-error --single-transaction --no-owner --no-privileges -d "$target" "$archive"
for table in users products orders payments delivery_jobs ledger_transactions payment_alerts product_versions bundle_items growth_accounts order_sources shopping_steps campaigns outreach flyway_schema_history; do
  query="SELECT count(*),md5(string_agg(row_to_json(t)::text,',' ORDER BY row_to_json(t)::text)) FROM $table t"
  before=$(psql -XAt -v ON_ERROR_STOP=1 -c "$query")
  after=$(psql -XAt -v ON_ERROR_STOP=1 -d "$target" -c "$query")
  [[ "$before" == "$after" ]]
  echo "$table verified (${after%%|*} rows)"
done
[[ $(psql -XAt -d "$target" -c "SELECT count(*) FROM orders o JOIN users u ON u.id=o.user_id JOIN delivery_jobs j ON j.order_id=o.id WHERE o.order_code='FS-ABCD1234' AND j.state='FAILED'") == 1 ]]
echo "Restore drill passed"
