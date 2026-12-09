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
  mkdir -p "${SHOP_ROOT}/uploads" "${SHOP_ROOT}/data"
  if [ "${STOREFRONT:-}" = "owned" ]; then
    SHOP_ROOT="$SHOP_ROOT" bash "$DIR/deploy/sync-www.sh" --no-build
  else
    mkdir -p "${SHOP_ROOT}/ps-admin"
    rsync -a --delete "$DIR/dist-admin/" "${SHOP_ROOT}/ps-admin/"
  fi
  TENANT_DIR="$DIR/tenants/${id}"
  if [ -d "$TENANT_DIR" ]; then
    if [ -f "$TENANT_DIR/config.json" ] && [ ! -f "${SHOP_ROOT}/config.json" ]; then
      cp "$TENANT_DIR/config.json" "${SHOP_ROOT}/config.json"
    fi
    for f in catalog.json cms.json seo.json; do
      if [ -f "$TENANT_DIR/$f" ] && [ ! -f "${SHOP_ROOT}/data/$f" ]; then
        cp "$TENANT_DIR/$f" "${SHOP_ROOT}/data/$f"
      fi
    done
    if [ -d "$TENANT_DIR/images" ]; then
      mkdir -p "${SHOP_ROOT}/images/demo"
      rsync -a "$TENANT_DIR/images/" "${SHOP_ROOT}/images/demo/"
    fi
  fi
  touch "${SHOP_ROOT}/data/seo-redirects.conf"
  systemctl restart "eticaret-admin@${id}"
  echo "tenant ok → ${id} ${SHOP_ORIGIN} ${ADMIN_PORT}"
done
