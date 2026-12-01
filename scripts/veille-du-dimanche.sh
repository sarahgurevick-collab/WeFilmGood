#!/usr/bin/env bash
# La veille du dimanche matin (Sarah, 01/12/2026 ; crontab de l'utilisateur wfg) :
#   1. les films et séries nouveaux (salle + plateformes) entrent dans la base ;
#   2. leurs mots-clés sont tirés de leur résumé public (modèles gratuits) ;
#   3. les films proches de tous les projets sont recalculés : un film nouveau
#      qui rejoint la page « Film proche » d'un projet allume la pastille du Menu.
# Sans personne et sans coût. Les mots-clés des PROJETS n'en font pas partie :
# ils restent faits par Claude en séance (fiches de lecture confidentielles).
set -euo pipefail
cd "$(dirname "$0")/.."
echo "=== $(date -Is) veille du dimanche"
INFO=$(node scripts/veille-films-nouveaux.mjs "${1:-10}")
echo "$INFO"
DOSSIER=$(node -e 'console.log(JSON.parse(process.argv[1]).dossier)' "$INFO")
LOTS=$(node -e 'console.log(JSON.parse(process.argv[1]).lots)' "$INFO")
if [ "$LOTS" -gt 0 ]; then
  node scripts/mots-cles-films-auto.mjs "$DOSSIER"
  python3 scripts/poser-mots-cles-films.py "$DOSSIER"
fi
docker exec supabase-db psql -U postgres -d postgres -At -v ON_ERROR_STOP=1 \
  -c "select calculer_tous_les_films_proches() as projets_calcules" \
  -c "select count(*) as films_nouveaux_sur_les_pages, count(distinct project_id) as projets_concernes from projet_films_orbite where nouveau_le > now() - interval '6 hours'"
echo "=== $(date -Is) fin"
