#!/bin/bash
# Tenant-agnostic: NODE_BIN veya PATH'teki node.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
export PATH="${PATH:-/usr/bin}:/usr/local/bin:/usr/bin:/bin"

pick() {
  if [ -n "${NODE_BIN:-}" ] && [ -x "${NODE_BIN}" ]; then
    echo "${NODE_BIN}"
    return
  fi
  local c
  for c in \
    "${DIR}/../.tools/node/bin/node" \
    /usr/bin/node \
    /usr/local/bin/node; do
    if [ -x "$c" ]; then
      echo "$c"
      return
    fi
  done
  command -v node
}

NODE="$(pick || true)"
if [ -z "${NODE:-}" ] || [ ! -x "$NODE" ]; then
  echo "node bulunamadı. NODE_BIN ile tam yolu verin." >&2
  exit 127
fi
exec "$NODE" "${DIR}/admin.mjs"
