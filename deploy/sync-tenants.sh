#!/bin/bash
# Tek kod, bütün kiracılar. owned vitrin + herkese admin.
# Kullanım: deploy/sync-tenants.sh [--no-build]
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
NODE_PATH="/root/projects/CEMAPI/.tools/node-v22.14.0-linux-x64/bin"
export PATH="${NODE_PATH}:/usr/sbin:/sbin:/usr/local/bin:/usr/bin:/bin"
cd "$DIR"

NO_BUILD=0
if [ "${1:-}" = "--no-build" ]; then
  NO_BUILD=1
fi

if [ "$NO_BUILD" != 1 ]; then
  npm run build:all
fi
test -f "$DIR/dist/index.html"
test -f "$DIR/dist-admin/index.html"

REG="$DIR/tenants/registry.json"
mapfile -t IDS < <(python3 -c 'import json,sys; [print(t["id"]) for t in json.load(open(sys.argv[1]))["tenants"]]' "$REG")
if [ "${#IDS[@]}" -eq 0 ]; then
  echo "registry boş" >&2
  exit 1
fi

SHOP_JS="$(python3 -c 'import re,pathlib; t=pathlib.Path("dist/index.html").read_text(); print(re.search(r"assets/index-[^\"\\s]+\.js", t).group(0))')"
ADMIN_JS="$(python3 -c 'import re,pathlib; t=pathlib.Path("dist-admin/index.html").read_text(); print(re.search(r"assets/index\.admin-[^\"\\s]+\.js", t).group(0))')"

for id in "${IDS[@]}"; do
  export PATH="${NODE_PATH}:/usr/sbin:/sbin:/usr/local/bin:/usr/bin:/bin"
  set -a
  # shellcheck disable=SC1090
  source "$DIR/tenants/${id}.env"
  set +a
  export PATH="${NODE_PATH}:/usr/sbin:/sbin:/usr/local/bin:/usr/bin:/bin"

  mkdir -p "${SHOP_ROOT}/uploads" "${SHOP_ROOT}/data"
  if [ "${STOREFRONT:-}" = "owned" ]; then
    SHOP_ROOT="$SHOP_ROOT" bash "$DIR/deploy/sync-www.sh" --no-build
    live="$(python3 -c 'import re,pathlib,sys; t=pathlib.Path(sys.argv[1]).read_text(); print(re.search(r"assets/index-[^\"\\s]+\.js", t).group(0))' "${SHOP_ROOT}/index.html")"
    if [ "$live" != "$SHOP_JS" ]; then
      echo "HASH UYUŞMADI owned ${id}: live=${live} dist=${SHOP_JS}" >&2
      exit 1
    fi
  else
    mkdir -p "${SHOP_ROOT}/ps-admin"
    rsync -a --delete "$DIR/dist-admin/" "${SHOP_ROOT}/ps-admin/"
    live="$(python3 -c 'import re,pathlib,sys; t=pathlib.Path(sys.argv[1]).read_text(); print(re.search(r"assets/index\.admin-[^\"\\s]+\.js", t).group(0))' "${SHOP_ROOT}/ps-admin/index.html")"
    if [ "$live" != "$ADMIN_JS" ]; then
      echo "HASH UYUŞMADI admin ${id}: live=${live} dist=${ADMIN_JS}" >&2
      exit 1
    fi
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

echo "sync-tenants ok → ${#IDS[@]} kiracı  shop=${SHOP_JS}  admin=${ADMIN_JS}"
