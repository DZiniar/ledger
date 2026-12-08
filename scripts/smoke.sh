#!/usr/bin/env bash
set -euo pipefail

base="${1:-http://localhost:3400}"
cookie="$(mktemp)"
trap 'rm -f "$cookie"' EXIT

echo "health"
curl -fsS "$base/api/health"
echo

echo "login"
curl -fsS -o /dev/null -c "$cookie" -d 'name=Smoke' -X POST "$base/login"

echo "chat"
stream="$(curl -fsS -N -b "$cookie" \
  -H 'content-type: application/json' \
  -d '{"message":"revenue by region"}' \
  "$base/api/chat")"

grep -q '"type":"thread"' <<<"$stream"
grep -q '"type":"text"' <<<"$stream"
grep -q '"type":"chart"' <<<"$stream"
grep -q '"type":"done"' <<<"$stream"

printf 'ok: thread, text, chart and done events all arrived\n'
