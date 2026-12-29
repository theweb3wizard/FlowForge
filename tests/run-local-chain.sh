#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="$(node -e 'const s=require("node:net").createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')"
LOG="$(mktemp)"
# Ephemeral fixture only, no fork, no user credentials or public RPC.
HARDHAT_DISABLE_TELEMETRY=true XDG_CACHE_HOME="$(mktemp -d)" node node_modules/hardhat/dist/src/cli.js --config tests/hardhat.config.ts node --network localRelease --hostname 127.0.0.1 --port "$PORT" >"$LOG" 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null || true; rm -f "$LOG"' EXIT
READY=0
for i in {1..40}; do
  kill -0 "$PID" 2>/dev/null || { echo "Local EVM failed to start"; exit 2; }
  if curl -fsS --max-time 1 -X POST -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' "http://127.0.0.1:$PORT" 2>/dev/null | grep -q '0x7a69'; then READY=1;break;fi
  sleep .3
done
test "$READY" = 1
FLOWFORGE_LOCAL_TEST_PORT="$PORT" node tests/chain-smoke.mjs
