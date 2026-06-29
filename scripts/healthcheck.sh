#!/usr/bin/env bash
set -euo pipefail

URL="${1:-http://localhost:3000/health}"

code=$(curl -s -o /dev/null -w '%{http_code}' "$URL")

if [ "$code" = "200" ]; then
  echo "OK ($code) — $URL"
  exit 0
else
  echo "DOWN ($code) — $URL"
  exit 1
fi
