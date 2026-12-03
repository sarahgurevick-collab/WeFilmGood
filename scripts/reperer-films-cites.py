#!/usr/bin/env python3
"""
Les films et les réalisateurs cités par les lecteurs dans les fiches de
lecture de WFG 2 (Sarah, 02/12/2026), et dans celles de WFG 1 qui ne sont
pas encore validées (03/12). Lancé toutes les dix minutes (crontab
de wfg, scripts/reperer-films-cites.sh) : chaque fiche déposée et pas encore
lue par ce script est comparée aux titres et aux réalisateurs de la base de
films (films_cnc). Ce qui est trouvé arrive dans le panneau « Films à voir »
de l'administration (tables films_cites, oeuvres_citees pour les séries, et
realisateurs_cites).

La fiche est confidentielle : son texte ne quitte pas le serveur, aucune IA
ne le lit. Seul un TITRE entre guillemets, absent de la base, est cherché
sur TMDB ; s'il y est (même titre, film connu), le film entre dans la base
(« oui, l'ajouter », Sarah, 02/12) — ses mots-clés viennent le dimanche,
avec la veille.

Règles (essayées sur les 1 222 fiches de WFG 1 déjà lues le 22/11) : un
titre compte s'il est écrit avec sa majuscule ET s'il est entre guillemets,
ou long de deux mots au moins, ou si le réalisateur du film est cité dans
la même fiche. Il reste des erreurs (« la Révolution française ») : Sarah
les retire d'un clic.

  python3 scripts/reperer-films-cites.py            # les fiches pas encore lues
  python3 scripts/reperer-films-cites.py --essai    # montre sans rien écrire
"""
import collections, difflib, json, os, re, subprocess, sys, unicodedata, urllib.parse, urllib.request, uuid

ESSAI = "--essai" in sys.argv
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def psql(sql):
    r = subprocess.run(
        ["docker", "exec", "-i", "supabase-db", "psql", "-U", "postgres", "-d", "postgres", "-At", "-v", "ON_ERROR_STOP=1"],
        input=sql, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit("psql : " + r.stderr[:500])
    return r.stdout.strip()


def sql_json(valeur):
    """Un littéral jsonb sûr : balise de citation tirée au hasard."""
    balise = "$j" + uuid.uuid4().hex + "$"
    return balise + json.dumps(valeur, ensure_ascii=False) + balise + "::jsonb"


def sans_accent(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def norm(s):
    s = sans_accent(s).lower().replace("’", "'").replace("œ", "oe")
    return re.sub(r"[^a-z0-9']+", " ", s).strip()


# l'article en tête, suivi d'une espace (sans elle, « Affranchis » perdait son « A »)
ARTICLES = r"^(?:(?:les|le|la|the|un|une|des|a|an|el|il|los|las|der|die|das)\s+|l')"


def coeur(titre):
    """Le titre sans son article : « Les Affranchis » se lit dans « des Affranchis »."""
    return re.sub(ARTICLES, "", norm(titre)).strip()


def texte_brut(html):
    t = re.sub(r"<[^>]+>", " ", html or "")
    for a, b in (("&nbsp;", " "), ("&amp;", "&"), ("&quot;", '"'), ("&#39;", "'"), ("&laquo;", "«"), ("&raquo;", "»")):
        t = t.replace(a, b)
    return re.sub(r"\s+", " ", t)


class Base:
    def __init__(self, films):
        self.par_titre = collections.defaultdict(list)
        compte = collections.Counter()
        for f in films:
            c = coeur(f["t"] or "")
            if len(c) >= 3:
                self.par_titre[c].append(f)
            for r in re.split(r",|;| et ", f["r"] or ""):
                r = r.strip()
                if len(r.split()) >= 2:
                    compte[r] += 1
        # le nom complet, dans les deux sens (le CNC écrit « DUMORA Marie »), ou
        # le nom de famille seul s'il ne désigne qu'un réalisateur d'au moins
        # trois films (« de Scorsese »)
        self.noms = {}
        famille = collections.defaultdict(set)
        for r, n in compte.items():
            mots = r.split()
            cnc = mots[0].isupper() and len(mots[0]) > 1
            nom_famille = mots[0] if cnc else mots[-1]
            lisible = " ".join(mots[1:] + [mots[0].title()]) if cnc else r
            self.noms[norm(r)] = lisible
            self.noms[norm(lisible)] = lisible
            if n >= 3:
                famille[sans_accent(nom_famille).lower()].add(lisible)
        self.famille = {k: next(iter(v)) for k, v in famille.items() if len(v) == 1 and len(k) >= 5}

    def reperer(self, html, titre_projet=""):
        """→ (films {id: (film, extrait)}, réalisateurs {nom: extrait}, titres inconnus entre guillemets)."""
        brut = texte_brut(html).replace("’", "'")
        jetons = [(m.group(0), m.start()) for m in re.finditer(r"[0-9A-Za-zÀ-ÖØ-öø-ÿœŒ]+'?", brut)]
        nj = [norm(j[0]) for j in jetons]
        extrait = lambda debut, fin: brut[max(0, debut - 70):fin + 50].strip()

        reals = {}
        for longueur in (2, 3, 4):
            for k in range(len(nj) - longueur + 1):
                n = " ".join(nj[k:k + longueur])
                if len(n) >= 8 and n in self.noms:
                    fin = jetons[k + longueur - 1][1] + len(jetons[k + longueur - 1][0])
                    reals.setdefault(self.noms[n], extrait(jetons[k][1], fin))
        # le nom de famille seul : seulement après « de », « chez », « façon »…
        # (« films de Scorsese »), sinon les personnages qui portent un nom
        # de réalisateur seraient pris pour lui
        for k, (mot, pos) in enumerate(jetons):
            cle = sans_accent(mot).lower()
            if cle in self.famille and mot[0].isupper() and not mot.isupper() and k > 0:
                contexte = norm(brut[max(0, pos - 40):pos])
                if (nj[k - 1] in ("de", "du", "d'", "chez", "facon", "par", "la")
                        and re.search(r"\b(films?|cinema|style|univers|oeuvre|maniere|facon|chez|a la|esprit|veine|signe|realise|culte|comme)\b", contexte)
                        and self.famille[cle] not in reals):
                    reals[self.famille[cle]] = extrait(pos, pos + len(mot))

        films = {}
        i = 0
        while i < len(jetons):
            pris = False
            for longueur in range(min(8, len(jetons) - i), 0, -1):
                cand = " ".join(nj[i:i + longueur]).replace("' ", "'").strip()
                c = re.sub(ARTICLES, "", cand).strip()
                if c != cand or c not in self.par_titre or c == coeur(titre_projet):
                    continue
                utiles = [m for m in c.split() if len(m) > 2]
                premier, debut = jetons[i]
                fin = jetons[i + longueur - 1][1] + len(jetons[i + longueur - 1][0])
                avant, apres = brut[max(0, debut - 12):debut], brut[fin:fin + 3]
                guillemets = bool(re.search(r"[«\"“]\s*((les|le|la|l'|the|un|une|des)\s*)?$", avant, re.I)) and bool(re.search(r"^\s*[»\"”]", apres))
                # « Les beaux gosses » : la majuscule peut être sur l'article
                majuscule = premier[0].isupper() or bool(re.search(r"\b(Les|Le|La|L'|The|Un|Une|Des)\s*$", avant))
                debut_phrase = bool(re.search(r"(^|[.!?:]\s*)((Les|Le|La|L'|The|Un|Une|Des)\s*)?$", avant))
                cands = self.par_titre[c]
                du_real = [f for f in cands if any(set(norm(r).split()) <= set(norm(f["r"] or "").split()) for r in reals)]
                ok = False
                if du_real and (majuscule or len(utiles) >= 3):
                    ok, cands = True, du_real
                elif guillemets and majuscule and len(c) >= 4 and not (len(utiles) < 2 and premier.isupper()):
                    ok = True
                elif majuscule and not debut_phrase and len(utiles) >= 2 and len(c) >= 10:
                    ok = len(utiles) >= 3 or any(j[0][0].isupper() for j in jetons[i + 1:i + longueur])
                if ok:
                    f = sorted(cands, key=lambda f: (f["tmdb"] is None, -(f["a"] or 0)))[0]
                    films.setdefault(f["id"], (f, extrait(debut, fin)))
                    i += longueur
                    pris = True
                    break
            if not pris:
                i += 1

        inconnus = {}
        for m in re.finditer(r"[«\"“]\s*([^«»\"“”]{3,60}?)\s*[»\"”]", brut):
            t = m.group(1).strip(" .,;:!?")
            c = coeur(t)
            if not t or not t[0].isupper() or t.isupper() or len(t.split()) > 7 or len(c) < 5:
                continue
            if c in self.par_titre or c == coeur(titre_projet):
                continue
            inconnus.setdefault(c, (t, extrait(m.start(), m.end())))
        return films, reals, list(inconnus.values())[:6]


def cle_tmdb():
    for ligne in open(os.path.join(RACINE, ".env.local"), encoding="utf-8"):
        if ligne.startswith("TMDB_API_KEY="):
            return ligne.split("=", 1)[1].strip().strip('"')
    return None


def tmdb(chemin, cle):
    url = "https://api.themoviedb.org/3" + chemin + ("&" if "?" in chemin else "?") + "api_key=" + cle
    try:
        with urllib.request.urlopen(url, timeout=15) as r:
            return json.load(r)
    except Exception as e:  # TMDB en panne : la fiche sera quand même marquée lue
        print("  TMDB :", e, file=sys.stderr)
        return None


GENRES = {99: "documentaire", 16: "animation"}


def chercher_sur_tmdb(titre, cle):
    """Le film de ce titre exact, s'il est connu (50 votes) et a un résumé français."""
    r = tmdb("/search/movie?language=fr-FR&include_adult=false&query=" + urllib.parse.quote(titre), cle)
    for f in (r or {}).get("results", [])[:5]:
        # le même titre, à une lettre près (« Syndrome and a century »)
        proche = max(difflib.SequenceMatcher(None, coeur(titre), coeur(f.get(k) or "")).ratio() for k in ("title", "original_title"))
        if proche < 0.92:
            continue
        if (f.get("vote_count") or 0) < 50 or len((f.get("overview") or "").strip()) < 80:
            continue
        d = tmdb(f"/movie/{f['id']}?language=fr-FR&append_to_response=credits", cle)
        if not d:
            return None
        return {
            "source": "tmdb", "tmdb_id": f["id"], "titre": d["title"], "norm": norm(d["title"]),
            "realisateur": ", ".join(c["name"] for c in (d.get("credits") or {}).get("crew", []) if c.get("job") == "Director") or None,
            "genre": next((GENRES[g["id"]] for g in d.get("genres", []) if g["id"] in GENRES), "fiction"),
            "annee": int((d.get("release_date") or "0")[:4] or 0) or None,
            "resume": (d.get("overview") or f["overview"]).strip(),
            "pays": ", ".join(p["iso_3166_1"] for p in d.get("production_countries", [])) or None,
            "affiche": d.get("poster_path") or "",
            "brut": {"note": d.get("vote_average"), "duree": d.get("runtime") or None, "votes": d.get("vote_count"),
                     "langue": d.get("original_language"), "genres_tmdb": [g["name"] for g in d.get("genres", [])],
                     "titre_original": d.get("original_title"), "cite_dans_une_fiche": True},
        }
    return None


def main():
    fiches = json.loads(psql("""
        select coalesce(json_agg(json_build_object('id', r.id, 'p', r.project_id, 'c', r.content, 't', (select p.title from projects p where p.id = r.project_id))), '[]')
          from reading_reports r
         where r.films_reperes_le is null and r.status in ('soumise', 'validee_admin')
           and length(coalesce(r.content, '')) > 50;""") or "[]")
    # Les fiches reprises de WFG 1 et pas encore validées (en cours, à
    # valider) : Sarah les relit comme celles de WFG 2 (03/12, 0363).
    fiches += json.loads(psql("""
        select coalesce(json_agg(json_build_object('wfg1', l.legacy_review_id, 'id', 'WFG 1 n° ' || l.legacy_review_id, 'p', l.project_id, 'c', l.content, 't', (select p.title from projects p where p.id = l.project_id))), '[]')
          from legacy_reading_reports l
         where l.films_reperes_le is null and l.statut in (0, 1) and l.project_id is not null
           and length(coalesce(l.content, '')) > 50;""") or "[]")
    if not fiches:
        return
    films = json.loads(psql("""
        select json_agg(json_build_object('id', id, 'tmdb', tmdb_id, 't', coalesce(titre_affiche, titre),
               'r', realisateur, 'a', coalesce(annee_sortie, annee_agrement))) from films_cnc;"""))
    base = Base(films)
    cle = cle_tmdb()
    for fiche in fiches:
        trouves, reals, inconnus = base.reperer(fiche["c"], fiche.get("t") or "")
        cites = [{"tmdb": f["tmdb"], "extrait": e} for f, e in trouves.values() if f["tmdb"]]
        # une série, ou un film sans numéro TMDB : rangés par leur numéro dans la base (0359)
        sans_tmdb = [{"id": f["id"], "extrait": e} for f, e in trouves.values() if not f["tmdb"]]
        ajoutes = []
        for titre, e in (inconnus if cle else []):
            film = chercher_sur_tmdb(titre, cle)
            if film:
                ajoutes.append(film)
                cites.append({"tmdb": film["tmdb_id"], "extrait": e})
        print(f"fiche {fiche['id']} : {len(trouves)} film(s) de la base, {len(ajoutes)} trouvé(s) sur TMDB, {len(reals)} réalisateur(s)")
        for f, e in trouves.values():
            print("   ", f["t"], "|", e[:110])
        for f in ajoutes:
            print("    + TMDB :", f["titre"], f["annee"])
        if ESSAI:
            print("    inconnus entre guillemets :", [t for t, _ in inconnus])
        for r, e in reals.items():
            print("    réal. :", r, "|", e[:90])
        if ESSAI:
            continue
        marque = (f"update legacy_reading_reports set films_reperes_le = now() where legacy_review_id = {int(fiche['wfg1'])};"
                  if "wfg1" in fiche
                  else f"update reading_reports set films_reperes_le = now() where id = '{fiche['id']}'::uuid;")
        psql(f"""
            begin;
            with j as (select jsonb_array_elements({sql_json(ajoutes)}) as j)
            insert into films_cnc (titre, titre_affiche, titre_normalise, realisateur, genre, annee_sortie, resume, pays, tmdb_id, affiche_tmdb, brut, source)
            select j->>'titre', j->>'titre', j->>'norm', j->>'realisateur', j->>'genre', (j->>'annee')::smallint, j->>'resume',
                   j->>'pays', (j->>'tmdb_id')::int, j->>'affiche', j->'brut', j->>'source'
              from j where not exists (select 1 from films_cnc f where f.tmdb_id = (j->>'tmdb_id')::int);
            insert into films_cites (tmdb_id, project_id, extrait)
            select (j->>'tmdb')::int, '{fiche['p']}'::uuid, j->>'extrait'
              from jsonb_array_elements({sql_json(cites)}) as j
            on conflict do nothing;
            insert into oeuvres_citees (film_id, project_id, extrait)
            select (j->>'id')::bigint, '{fiche['p']}'::uuid, j->>'extrait'
              from jsonb_array_elements({sql_json(sans_tmdb)}) as j
            on conflict do nothing;
            insert into realisateurs_cites (project_id, realisateur, extrait)
            select '{fiche['p']}'::uuid, j->>'r', j->>'e'
              from jsonb_array_elements({sql_json([{"r": r, "e": e} for r, e in reals.items()])}) as j
            on conflict do nothing;
            {marque}
            commit;""")


if __name__ == "__main__":
    main()
