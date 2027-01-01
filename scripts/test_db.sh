#!/bin/sh
# Tests the database rules on a temporary PostgreSQL, never on the real one.
set -eu
bin=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)
[ -n "$bin" ] || { echo "PostgreSQL is not installed." >&2; exit 1; }
dir=$(mktemp -d)
trap '"$bin/pg_ctl" -D "$dir/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
"$bin/initdb" -D "$dir/data" -U postgres -A trust --no-sync >/dev/null
# Reached through a file in the temporary folder only, not over the network.
"$bin/pg_ctl" -D "$dir/data" -o "-k $dir -c listen_addresses='' -c fsync=off" -l "$dir/log" -w start >/dev/null
"$bin/psql" -X -h "$dir" -U postgres -d postgres -f supabase/test.sql 2>&1
