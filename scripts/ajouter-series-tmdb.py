#!/usr/bin/env python3
"""Ajoute à la base des films (films_cnc) les séries récupérées sur TMDB
(scripts/recuperer-series-tmdb.mjs ; demande de Sarah, 29/11/2026).

  python3 -I scripts/ajouter-series-tmdb.py ~/imports/tmdb-series-2026-11-29.json

source = 'tmdb-serie'. Le numéro TMDB de la série n'est PAS mis dans tmdb_id :
les séries et les films ont chacun leur numérotation chez TMDB, un même
numéro désignerait deux œuvres (films cités, fiches…). Il est dans brut->tmdb,
et lien mène à la page de la série. « realisateur » = les créateurs.
Rejouable : n'ajoute que les séries absentes, ne supprime jamais rien
(un film effacé emporterait les « films à voir » posés par Sarah).
"""
import json, re, subprocess, sys, unicodedata

SOURCE = "tmdb-serie"
ART = {"le", "la", "les", "l", "un", "une", "des", "the", "il", "el", "las", "los", "das", "der", "die", "ein", "eine"}


def norm(t):
    t = str(t or "").replace("œ", "oe").replace("Œ", "oe").replace("æ", "ae").replace("&", " et ")
    t = "".join(c for c in unicodedata.normalize("NFD", t) if not unicodedata.combining(c)).lower()
    m = re.sub(r"[^a-z0-9]+", " ", t).strip().split(" ")
    if len(m) > 1 and m[0] in ART:
        m.pop(0)
    return " ".join(m)


lignes = []
for s in json.load(open(sys.argv[1])):
    lignes.append({
        "titre": s["titre"],
        "norm": norm(s["titre"]),
        "realisateur": s["createurs"],
        "genre": s["genre"],
        "annee": s["annee"],
        "resume": s["resume"],
        "pays": s["pays"],
        "lien": f"https://www.themoviedb.org/tv/{s['tmdb']}?language=fr",
        "brut": {k: s[k] for k in ("tmdb", "titre_original", "langue", "annee_fin", "genres_tmdb", "saisons",
                                   "episodes", "chaines", "statut", "langue_resume", "votes", "note")},
    })

sql = f"""begin;
insert into films_cnc (titre, titre_affiche, titre_normalise, realisateur, genre, annee_sortie, resume,
                       pays, lien, brut, source)
select j->>'titre', j->>'titre', j->>'norm', j->>'realisateur', j->>'genre', (j->>'annee')::smallint,
       j->>'resume', j->>'pays', j->>'lien', j->'brut', '{SOURCE}'
  from jsonb_array_elements($J${json.dumps(lignes, ensure_ascii=False)}$J$::jsonb) j
 where not exists (select 1 from films_cnc f where f.source = '{SOURCE}' and f.lien = j->>'lien');
commit;
select count(*) from films_cnc where source = '{SOURCE}';
"""
p = subprocess.run(["docker", "exec", "-i", "supabase-db", "psql", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1"],
                   input=sql, text=True, capture_output=True)
print(p.stdout, p.stderr)
print(len(lignes), "séries préparées")
