#!/usr/bin/env bash
# يختبر الترحيل على PostgreSQL محلي مؤقت. لا يتصل بأي خادم خارجي
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); bin=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1 || true)
[ -n "$bin" ] || bin=$(dirname "$(command -v initdb)")
tmp=$(mktemp -d); as=()
if [ "$(id -u)" = 0 ]; then chown postgres "$tmp"; as=(runuser -u postgres --); fi
trap '(cd /; "${as[@]}" "$bin/pg_ctl" -D "$tmp/d" -m immediate stop >/dev/null 2>&1 || true); rm -rf "$tmp"' EXIT
cd /
"${as[@]}" "$bin/initdb" -D "$tmp/d" -U postgres -A trust --locale=C.UTF-8 -E UTF8 >/dev/null
"${as[@]}" "$bin/pg_ctl" -D "$tmp/d" -o "-c listen_addresses='' -k $tmp" -w start >/dev/null
q=(psql -X -q -h "$tmp" -U postgres -v ON_ERROR_STOP=1)
"${q[@]}" < "$here/stub.sql"
for f in "$here"/../migrations/*.sql; do "${q[@]}" -1 < "$f"; done
"${q[@]}" -t -A < "$here/rules.sql" 2>&1 | grep -v '^$'
