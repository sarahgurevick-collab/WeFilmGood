#!/usr/bin/env bash
# Toutes les dix minutes (crontab de wfg) : les films et les réalisateurs cités
# dans les fiches de lecture qui viennent d'être déposées (Sarah, 02/12/2026).
# Ne dit rien quand il n'y a pas de fiche nouvelle.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 scripts/reperer-films-cites.py
