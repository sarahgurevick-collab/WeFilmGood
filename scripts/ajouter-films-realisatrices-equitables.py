#!/usr/bin/env python3
"""Ajoute à la base des films (films_cnc) les films de Réalisatrices Équitables
(29/11/2026, Sarah) : le répertoire Dames des vues et les films de leurs deux
listes choisies (100 films canadiens, 50 films réalisés par des femmes) que
Dames des vues n'a pas, trouvés sur TMDB.

  python3 -I scripts/ajouter-films-realisatrices-equitables.py

Entrées (préparées depuis la copie du site du 28/11, hors du dépôt) :
  ~/imports/realisatrices-equitables/ddv-a-ajouter.json
  ~/imports/realisatrices-equitables/listes-a-ajouter.json
Rejouable : n'ajoute que les films absents (même lien et même titre) ; ne
supprime jamais rien — un film effacé emporterait les « films à voir » posés
par Sarah (projet_films_a_voir, on delete cascade).
"""
import json, os, re, subprocess

D = os.path.expanduser("~/imports/realisatrices-equitables")
SOURCE = "realisatrices-equitables"
lignes = []

for f in json.load(open(f"{D}/ddv-a-ajouter.json")):
    if f.get("deja"):
        continue  # déjà dans la base (film agréé par le CNC)
    prix = f["prix"].strip()
    garde = prix and not re.match(r"(en )?(nomination|sélection|selection)", prix, re.I)
    lignes.append({
        "titre": f["titre"],
        "norm": f["norm"],
        "realisateur": ", ".join(f["realisatrices"]),
        "genre": f["genre"],
        "annee": f["annee"],
        "resume": f["resume"] or None,
        "pays": "CA",
        "lien": f"https://realisatrices-equitables.com/dames-des-vues/films/{f['slug']}/",
        "prix": [prix] if garde else None,
        "tmdb_id": None,
        "brut": {
            "origine": "Dames des vues",
            "infos": f["meta"],
            "duree": f["duree"],
            "themes": f["themes"],
            "prix": prix or None,
            "distribution": f["distribution"] or None,
            "video_en_ligne": bool(f["video"]),
            "gratuit": bool(f["gratuit"]),
            "listes": f.get("listes") or [],
        },
    })

for t in json.load(open(f"{D}/listes-a-ajouter.json")):
    lignes.append({
        "titre": t["titre_tmdb"],
        "norm": None,
        "realisateur": t["realisateur"],
        "genre": t["genre"],
        "annee": t["annee"],
        "resume": t["resume"],
        "pays": t["pays"],
        "lien": "https://realisatrices-equitables.com/100-meilleurs-films-canadiens-par-realisatrices-equitables-et-films-fatales-montreal/"
        if "100 films canadiens" in t["listes"]
        else "https://realisatrices-equitables.com/50-films-realises-par-des-femmes-fr/",
        "prix": None,
        "tmdb_id": t["tmdb_id"],
        "brut": {"origine": "listes Réalisatrices Équitables", "listes": t["listes"], "duree": t["duree"],
                 "langue_resume": t.get("langue_resume", "fr")},
    })

# titre_normalise : même règle que scripts/films-cnc-outils.mjs (normaliserTitre)
ART = {"le", "la", "les", "l", "un", "une", "des", "the", "il", "el", "las", "los", "das", "der", "die", "ein", "eine"}
import unicodedata
def norm(t):
    t = re.sub(r"\s*\((l['’]|le|la|les|un|une|des|the|il|el|las|los|das|der|die|ein|eine)\)\s*", " ", t, flags=re.I)
    t = t.replace("œ", "oe").replace("Œ", "oe").replace("æ", "ae").replace("&", " et ")
    t = "".join(c for c in unicodedata.normalize("NFD", t) if not unicodedata.combining(c)).lower()
    m = re.sub(r"[^a-z0-9]+", " ", t).strip().split(" ")
    if len(m) > 1 and m[0] in ART:
        m.pop(0)
    return " ".join(m)
for l in lignes:
    l["norm"] = norm(l["titre"])

sql = f"""begin;
insert into films_cnc (titre, titre_affiche, titre_normalise, realisateur, genre, annee_sortie, resume,
                       pays, lien, prix, tmdb_id, brut, source)
select j->>'titre', j->>'titre', j->>'norm', nullif(j->>'realisateur', ''), j->>'genre', (j->>'annee')::smallint,
       j->>'resume', j->>'pays', j->>'lien',
       case when j->'prix' is null or jsonb_typeof(j->'prix') = 'null' then null
            else array(select jsonb_array_elements_text(j->'prix')) end,
       (j->>'tmdb_id')::int, j->'brut', '{SOURCE}'
  from jsonb_array_elements($J${json.dumps(lignes, ensure_ascii=False)}$J$::jsonb) j
 where not exists (select 1 from films_cnc f where f.source = '{SOURCE}'
                     and f.lien = j->>'lien' and f.titre_normalise = j->>'norm');
commit;
select count(*) from films_cnc where source = '{SOURCE}';
"""
p = subprocess.run(["docker", "exec", "-i", "supabase-db", "psql", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1"],
                   input=sql, text=True, capture_output=True)
print(p.stdout, p.stderr)
print(len(lignes), "films préparés")
