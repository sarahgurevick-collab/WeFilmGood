#!/usr/bin/env bash
# Construit la nouvelle version du site SANS toucher à celle qui est en marche
# (13/12/2026, Sarah : « Oui, corrige »). Avant, la construction vidait le
# dossier du site en service : pendant une minute ou deux, des pages (dont le
# lien de connexion) tombaient en erreur, et un build raté cassait l'affichage.
#
# Deux dossiers se relaient, .next/version-a et .next/version-b :
#   .next/version-en-service : celui que le site utilise (écrit au démarrage) ;
#   .next/version-prete      : celui du prochain démarrage (écrit ici, à la fin
#                              d'une construction réussie seulement).
# Se lance par « npm run build » ; le redémarrage du service fait l'échange.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .next

# Une seule construction à la fois (plusieurs séances travaillent ici).
exec 9>.next/construction.verrou
flock -w 900 9 || { echo "Une autre construction est en cours depuis 15 minutes : abandon." >&2; exit 1; }

en_service=$(cat .next/version-en-service 2>/dev/null || true)
if [ "$en_service" = version-a ]; then cible=version-b; else cible=version-a; fi
autre=$([ "$cible" = version-a ] && echo version-b || echo version-a)

# Si la version prête est celle qu'on va réécrire (construite mais jamais mise
# en service), un redémarrage pendant la construction doit garder l'actuelle.
if [ "$(cat .next/version-prete 2>/dev/null || true)" = "$cible" ]; then
  if [ -n "$en_service" ]; then echo "$en_service" > .next/version-prete; else rm -f .next/version-prete; fi
fi

# Les types des versions précédentes citent des pages peut-être supprimées
# depuis ; le site en marche ne s'en sert pas. Les données gardées en cache
# dans la cible datent de deux versions : on repart à neuf.
rm -rf .next/types .next/dev/types ".next/$autre/types" ".next/$cible/cache/fetch-cache"

# La clé qui nomme les boutons et formulaires (Next la range dans le cache, 14
# jours) doit être la même dans les deux dossiers : sinon, après chaque mise en
# ligne, ceux d'une page déjà ouverte chez un membre ne répondent plus.
mkdir -p .next/cache ".next/$cible/cache"
[ -f .next/cache/.rscinfo ] && cp .next/cache/.rscinfo ".next/$cible/cache/.rscinfo"

echo "Construction dans .next/$cible (en service : ${en_service:-.next})"
DOSSIER_VERSION=".next/$cible" node_modules/.bin/next build "$@" 9>&-

[ -f ".next/$cible/BUILD_ID" ] || { echo "Construction incomplète : rien n'est changé." >&2; exit 1; }
[ -f ".next/$cible/cache/.rscinfo" ] && cp ".next/$cible/cache/.rscinfo" .next/cache/.rscinfo
echo "$cible" > .next/version-prete.tmp
mv .next/version-prete.tmp .next/version-prete
