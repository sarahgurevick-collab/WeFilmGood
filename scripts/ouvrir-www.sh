#!/usr/bin/env bash
# Donne www.wefilmgood.com au nouveau site (préparé le 17/12/2026 avec Sarah).
# À lancer avec sudo. Marche à suivre complète : scripts/PASSAGE-A-WWW.md.
#
#   sudo bash scripts/ouvrir-www.sh essai    ne change rien : montre les réglages prévus
#   sudo bash scripts/ouvrir-www.sh ouvrir   installe www et son certificat (app. reste en marche)
#   sudo bash scripts/ouvrir-www.sh renvoyer envoie app. vers www (à faire une fois www testé)
#   sudo bash scripts/ouvrir-www.sh retour   remet app. comme avant
set -euo pipefail

ACTION="${1:-essai}"
DISPO=/etc/nginx/sites-available
ACTIF=/etc/nginx/sites-enabled
APP=app.wefilmgood.com
WWW=www.wefilmgood.com
SERVEUR=72.61.16.224
COPIE=/root/nginx-app-avant-www.conf

[ "$(id -u)" = 0 ] || { echo "À lancer avec sudo." >&2; exit 1; }

# Les réglages de www : ceux d'app., sans les lignes du certificat (certbot
# pose les siennes), et les images de l'ancien site servies par ancien.
reglages_www() {
  python3 -I - "$DISPO/$APP" <<'PY'
import re, sys
texte = open(sys.argv[1]).read()
# Le premier bloc « server { … } » qui sert vraiment le site (proxy_pass).
blocs, i = [], 0
for m in re.finditer(r'^\s*server\s*\{', texte, re.M):
    if m.start() < i: continue
    n, j = 0, m.end() - 1
    while True:
        n += {'{': 1, '}': -1}.get(texte[j], 0)
        j += 1
        if n == 0: break
    blocs.append(texte[m.start():j].strip()); i = j
blocs = [b for b in blocs if 'proxy_pass' in b]
if len(blocs) != 1:
    sys.exit("Réglages d'app. inattendus : %d blocs servent le site, il en faut 1." % len(blocs))
lignes = [l for l in blocs[0].split('\n')
          if 'managed by Certbot' not in l and not re.match(r'\s*(listen|ssl_|http2)\b', l)]
b = '\n'.join(lignes).replace('app.wefilmgood.com', 'www.wefilmgood.com')
b = re.sub(r'server\s*\{', '''server {
    listen 80;
    listen [::]:80;

    # Les images et les PDF de l'ancien site, dans dix ans d'emails envoyes.
    location ^~ /assets/ {
        return 301 https://ancien.wefilmgood.com$request_uri;
    }
''', b, count=1)
print(b)
PY
}

# app. -> www, sauf /api (HelloAsso et les taches de nuit appellent app.) et
# sauf les envois de formulaires des pages deja ouvertes.
reglages_app() {
  python3 -I - "$DISPO/$APP" <<'PY'
import re, sys
texte = open(sys.argv[1]).read()
if 'vers_www' in texte: sys.exit("app. renvoie deja vers www.")
renvoi = '''
    # Passage a www.wefilmgood.com (scripts/ouvrir-www.sh)
    set $vers_www 1;
    if ($request_uri ~ "^/(api|\\.well-known)/") { set $vers_www 0; }
    if ($request_method !~ "^(GET|HEAD)$") { set $vers_www 0; }
    if ($vers_www) { return 301 https://www.wefilmgood.com$request_uri; }
'''
p = texte.index('proxy_pass')
m = [x for x in re.finditer(r'server_name\s+[^;]*;', texte) if x.end() < p][-1]
print(texte[:m.end()] + renvoi + texte[m.end():], end='')
PY
}

recharger() { nginx -t && systemctl reload nginx; }

case "$ACTION" in
  essai)
    echo "----- réglages actuels d'app. -----"; cat "$DISPO/$APP"
    echo; echo "----- réglages prévus pour www -----"; reglages_www
    echo; echo "----- app. une fois renvoyé vers www -----"; reglages_app
    echo; echo "=== TERMINE : rien n'a été changé ==="
    ;;
  ouvrir)
    for dns in ns1.o2switch.net ns2.o2switch.net 1.1.1.1 8.8.8.8; do
      vu=$(dig +short "@$dns" "$WWW" A | tail -1)
      [ "$vu" = "$SERVEUR" ] || { echo "Pas encore : $dns voit www à « $vu ». Rien n'a été changé." >&2; exit 1; }
    done
    reglages_www > "/root/$WWW.nouveau"
    mv "/root/$WWW.nouveau" "$DISPO/$WWW"
    ln -sf "$DISPO/$WWW" "$ACTIF/$WWW"
    if ! recharger; then
      rm -f "$ACTIF/$WWW"; nginx -t
      echo "Réglages refusés : www retiré, app. n'a pas bougé." >&2; exit 1
    fi
    certbot --nginx -d "$WWW" --non-interactive --redirect --keep-until-expiring
    echo "=== TERMINE : www est ouvert ==="
    ;;
  renvoyer)
    curl -sf -o /dev/null "https://$WWW/connexion" || { echo "www ne répond pas : rien n'a été changé." >&2; exit 1; }
    reglages_app > "/root/$APP.nouveau"
    cp -p "$DISPO/$APP" "$COPIE"
    cat "/root/$APP.nouveau" > "$DISPO/$APP"; rm -f "/root/$APP.nouveau"
    if ! recharger; then
      cat "$COPIE" > "$DISPO/$APP"; recharger
      echo "Réglages refusés : app. remis comme avant." >&2; exit 1
    fi
    echo "=== TERMINE : app. renvoie vers www ==="
    ;;
  retour)
    [ -f "$COPIE" ] || { echo "Rien à remettre : app. n'a pas été changé." >&2; exit 1; }
    cat "$COPIE" > "$DISPO/$APP"; recharger
    echo "=== TERMINE : app. est comme avant ==="
    ;;
  *) echo "essai, ouvrir, renvoyer ou retour" >&2; exit 1 ;;
esac
