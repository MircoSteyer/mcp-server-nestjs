#!/usr/bin/env bash
#
# MCP Streamable HTTP smoke test: initialize -> tools/list -> tools/call.
# Works against both the stateful raw-sdk server and the stateless rekog server
# (it only sends Mcp-Session-Id if the server handed one back).
#
# Usage: ./scripts/smoke.sh [port]   (default 3001)
set -euo pipefail

PORT="${1:-3001}"
URL="http://localhost:${PORT}/mcp"
ACCEPT='application/json, text/event-stream'
HDRS=(-H 'Content-Type: application/json' -H "Accept: ${ACCEPT}")

# strip SSE framing ("event: ..." / "data: ") so jq-less greps still work
unwrap() { sed -e 's/^event: .*//' -e 's/^data: //' | tr -d '\r' | grep -v '^$'; }

echo "==> initialize  ($URL)"
init_body='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke.sh","version":"1.0.0"}}}'
tmp_hdr="$(mktemp)"
curl -sS -D "$tmp_hdr" "${HDRS[@]}" -X POST "$URL" -d "$init_body" | unwrap

SID="$(grep -i '^mcp-session-id:' "$tmp_hdr" | tr -d '\r' | awk '{print $2}' || true)"
rm -f "$tmp_hdr"
SESSION_HDR=()
if [[ -n "$SID" ]]; then
  echo "    session: $SID (stateful)"
  SESSION_HDR=(-H "mcp-session-id: ${SID}")
  # stateful servers expect the initialized notification before further calls
  curl -sS -o /dev/null "${HDRS[@]}" ${SESSION_HDR[@]+"${SESSION_HDR[@]}"} -X POST "$URL" \
    -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
else
  echo "    no session id (stateless)"
fi

echo "==> tools/list"
curl -sS "${HDRS[@]}" ${SESSION_HDR[@]+"${SESSION_HDR[@]}"} -X POST "$URL" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' | unwrap |
  grep -o '"name":"[a-z_]*"' | sort -u

echo "==> tools/call low_stock_products {threshold: 4}"
curl -sS "${HDRS[@]}" ${SESSION_HDR[@]+"${SESSION_HDR[@]}"} -X POST "$URL" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"low_stock_products","arguments":{"threshold":4}}}' | unwrap

echo
echo "OK"
