#!/bin/sh
# Rebuild and (re)start the prod server on :5190 (only ever touches this port).
cd "$(dirname "$0")/.." || exit 1
lsof -ti tcp:5190 | xargs -r kill 2>/dev/null
npm run build >/dev/null 2>&1 || { echo BUILD FAILED; exit 1; }
nohup npx next start -p 5190 >/dev/null 2>&1 &
sleep 3
