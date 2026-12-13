#!/usr/bin/env bash
# Démarre le site sur la dernière version construite (voir construire.sh).
# Se lance par « npm start » ; le service wefilmgood-app s'en sert.
set -euo pipefail
cd "$(dirname "$0")/.."

for version in "$(cat .next/version-prete 2>/dev/null || true)" "$(cat .next/version-en-service 2>/dev/null || true)"; do
  if [ -n "$version" ] && [ -f ".next/$version/BUILD_ID" ]; then
    echo "$version" > .next/version-en-service
    echo "Site démarré sur .next/$version"
    export DOSSIER_VERSION=".next/$version"
    exec node_modules/.bin/next start "$@"
  fi
done

# Pas encore de version a/b : l'ancien dossier unique.
rm -f .next/version-en-service
exec node_modules/.bin/next start "$@"
