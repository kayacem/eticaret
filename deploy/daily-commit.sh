#!/bin/bash
# Günlük değişiklikleri GitHub kayacem/eticaret main'e gönderir.
set -euo pipefail
REPO="/root/projects/biointense/eticaret"
cd "$REPO"

export GIT_TERMINAL_PROMPT=0
export PATH="/usr/bin:/usr/local/bin:/root/.local/bin:${PATH:-}"
export HOME="${HOME:-/root}"

if ! git remote get-url github >/dev/null 2>&1; then
  git remote add github https://github.com/kayacem/eticaret.git
fi

if [ -z "$(git status --porcelain)" ]; then
  echo "daily-commit: değişiklik yok"
  exit 0
fi

DAY="$(TZ=Europe/Istanbul date +%Y-%m-%d)"
git add -A
if git diff --cached --quiet; then
  echo "daily-commit: stage boş"
  exit 0
fi

git -c user.name="Cem Kaya" -c user.email="jemkaya@gmail.com" commit -m "$(cat <<EOF
Daily work ${DAY}

EOF
)"
git push github HEAD:main
echo "daily-commit: ${DAY} gönderildi"
