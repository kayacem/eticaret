#!/bin/bash
# Tek kod, bütün kiracılar. owned vitrin + herkese admin.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="/root/projects/CEMAPI/.tools/node-v22.14.0-linux-x64/bin:${PATH}"
cd "$DIR"

npm run build:all

REG="$DIR/tenants/registry.json"
mapfile -t IDS < <(python3 -c 'import json,sys; [print(t["id"]) for t in json.load(open(sys.argv[1]))["tenants"]]' "$REG")

for id in "${IDS[@]}"; do
  # shellcheck disable=SC1090
  set -a
  source "$DIR/tenants/${id}.env"
  set +a
  if [ "${STOREFRONT:-}" = "owned" ]; then
    SHOP_ROOT="$SHOP_ROOT" bash "$DIR/deploy/sync-www.sh" --no-build
  else
    mkdir -p "${SHOP_ROOT}/ps-admin" "${SHOP_ROOT}/uploads" "${SHOP_ROOT}/data"
    rsync -a --delete "$DIR/dist-admin/" "${SHOP_ROOT}/ps-admin/"
  fi
  systemctl restart "eticaret-admin@${id}"
  echo "tenant ok → ${id} ${SHOP_ORIGIN} ${ADMIN_PORT}"
done
