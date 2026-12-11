#!/usr/bin/env bash
# Local stack smoke: services reachable on localhost, postgres has NO egress.
set -u
cd "$(dirname "$0")"
if docker compose version >/dev/null 2>&1; then DC="docker compose"; else DC="docker-compose"; fi

fail() { echo "SMOKE FAIL: $1" >&2; exit 1; }

pg_isready -h 127.0.0.1 -p 5433 || fail "postgres not ready on 127.0.0.1:5433"
curl -sf 127.0.0.1:9000/minio/health/live || fail "minio not live on :9000"
curl -sf 127.0.0.1:8181/v1/config >/dev/null || fail "iceberg-rest not answering on :8181"
# egress must fail; run only if postgres is actually up, else this passes vacuously
$DC exec -T postgres true || fail "postgres container not running"
if $DC exec -T postgres sh -c 'wget -q -T 3 -O- https://example.com' >/dev/null 2>&1; then
  fail "postgres has internet egress (DNS name)"
fi
# IP literal too: DNS failure alone must not make the check pass
if $DC exec -T postgres sh -c 'wget -q -T 3 -O- http://1.1.1.1' >/dev/null 2>&1; then
  fail "postgres has internet egress (IP literal)"
fi
echo "SMOKE OK"
