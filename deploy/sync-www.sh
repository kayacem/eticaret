#!/bin/bash
# Vitrini kopyala; tenant config.json ve uploads silinmez.
set -euo pipefail
ROOT="${SHOP_ROOT:-/var/www/biointense.com.tr}"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$DIR"
if [ "${1:-}" != "--no-build" ]; then
  npm run build
fi
mkdir -p "$ROOT/uploads"
rsync -a \
    --exclude='.well-known' \
    --exclude='config.json' \
    --exclude='uploads' \
    --exclude='data' \
    dist/ "$ROOT/"
# Eski hash'li JS silinmesin: tarayıcı eski index.html tutuyorsa boş sayfa olmasın.
if [ ! -f "$ROOT/config.json" ]; then
  cp dist/config.json "$ROOT/config.json"
fi
echo "sync ok → $ROOT"
