#!/usr/bin/env python3
"""Ajoute dans films_cnc (source 'dokweb') les documentaires relevés par
~/imports/dokweb/releve.py, et leurs sociétés dans films_contacts.

  python3 scripts/ajouter-films-dokweb.py            # essai, n'écrit rien
  python3 scripts/ajouter-films-dokweb.py --ecrire

N'ajoute que l'absent : un film déjà dans la base reçoit seulement ses contacts.
"""
import json, os, re, subprocess, sys, unicodedata

SRC = os.path.expanduser("~/imports/dokweb/films_suite.jsonl" if "--suite" in sys.argv else "~/imports/dokweb/films_fr.jsonl")
PSQL = ["docker", "exec", "-i", "supabase-db", "psql", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1"]

def sql(q):
    p = subprocess.run(PSQL, input=q, text=True, capture_output=True)
    if p.returncode: sys.exit(p.stderr)
    return p.stdout

def norme(s):
    s = unicodedata.normalize("NFKD", (s or "").lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", s).strip()

films = [json.loads(l) for l in open(SRC)]
if "--suite" in sys.argv:  # la suite garde aussi les films sans email, sans titre : on ne range que les films avec email
    films = [f for f in films if f.get("title") and any(c.get("emails") for c in f.get("companies", []))]
noms = sorted({p.strip() for f in films for p in f.get("Countries of production/coproduction", "").split(",") if p.strip()})
js = """const d=new Intl.DisplayNames(['en'],{type:'region',fallback:'none'}),m={};
for(const a of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')for(const b of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){const n=d.of(a+b);if(n&&!m[n])m[n]=a+b}
const autres={'Czech Republic':'CZ','Bosnia and Herzegovina':'BA','Turkey':'TR','United Kingdom':'GB','United States':'US','USA':'US','Russian Federation':'RU','Macedonia':'MK','Palestine':'PS','Myanmar':'MM','Republic of Korea':'KR','Korea, Republic of':'KR','Congo':'CG','Ivory Coast':'CI','Hong Kong':'HK','Korea (Republic of)':'KR','State of':'PS','Syrian Arab Republic':'SY','United States of America':'US','Congo (Democratic Republic of the)':'CD'};
console.log(JSON.stringify(Object.fromEntries(JSON.parse(process.argv[1]).map(n=>[n,autres[n]||m[n]||null]))))"""
codes = json.loads(subprocess.run(["node", "-e", js, json.dumps(noms)], text=True, capture_output=True, check=True).stdout)
inconnus = [n for n, c in codes.items() if not c]

base = {}
for l in sql("select json_build_object('id',id,'t',titre,'a',titre_affiche,'r',realisateur) from films_cnc").splitlines():
    x = json.loads(l)
    for t in (x["t"], x["a"]):
        if t: base.setdefault(norme(t), []).append(x)

nouveaux, deja = [], 0
for f in films:
    titre = f["title"].strip()
    orig = (f.get("Original title") or "").strip()
    pays = [codes.get(p.strip()) for p in f.get("Countries of production/coproduction", "").split(",") if p.strip()]
    pays = list(dict.fromkeys(p for p in pays if p))
    an = re.search(r"(?:19|20)\d\d", f.get("Year of production", "") + " " + f.get("Production stage", ""))
    mots_real = set(norme(f.get("director")).split())
    existant = None
    for t in (titre, orig):
        for x in base.get(norme(t), []) if t else []:
            if mots_real & {m for m in norme(x["r"]).split() if len(m) > 2}:
                existant = x["id"]
    deja += bool(existant)
    contacts = [{"societe": c["name"], "role": c["role"], "emails": c["emails"], "telephone": c["phone"] or None,
                 "adresse": c["address"] or None, "web": (c["web"] or [None])[0], "page": c["page"] or None}
                for c in f.get("companies", []) if c["name"]]
    nouveaux.append({
        "existant": existant, "titre": titre,
        "titre_affiche": orig if pays[:1] == ["FR"] and orig and norme(orig) != norme(titre) else None,
        "titre_normalise": norme(titre),
        "realisateur": re.sub(r"\s+,", ",", f.get("director") or "") or None,
        "annee": int(an.group()) if an else None,
        "resume": f.get("synopsis") or None,
        "pays": ", ".join(pays) or None,
        "lien": f["url"], "brut": {"dokweb": f["uuid"], "duree": f.get("Running time"), "langues": f.get("Languages"),
                                   "sous_titres": f.get("Subtitles"), "categories": f.get("Categories"), "titre_original": orig},
        "contacts": contacts,
    })

print(len(films), "fiches ;", deja, "déjà dans la base ; pays non reconnus :", inconnus)
if "--ecrire" not in sys.argv: sys.exit()

sql("""begin;
do $pose$
declare j json; v bigint;
begin
  for j in select * from json_array_elements($J$""" + json.dumps(nouveaux, ensure_ascii=False) + """$J$::json) loop
    v := coalesce((j->>'existant')::bigint,
                  (select id from films_cnc where source = 'dokweb' and brut->>'dokweb' = j->'brut'->>'dokweb'));
    if v is null then
      insert into films_cnc (titre, titre_affiche, titre_normalise, realisateur, annee_sortie, genre, resume, pays, lien, brut, source)
      values (j->>'titre', j->>'titre_affiche', j->>'titre_normalise', j->>'realisateur', (j->>'annee')::smallint,
              'documentaire', j->>'resume', j->>'pays', j->>'lien', (j->'brut')::jsonb, 'dokweb')
      returning id into v;
    end if;
    update films_cnc set pays = j->>'pays' where id = v and source = 'dokweb';
    delete from films_contacts where film_id = v and source = 'dokweb';
    insert into films_contacts (film_id, societe, role, emails, telephone, adresse, web, page)
    select v, c->>'societe', c->>'role', array(select json_array_elements_text(c->'emails')),
           c->>'telephone', c->>'adresse', c->>'web', c->>'page'
      from json_array_elements(j->'contacts') c;
  end loop;
end;
$pose$;
commit;""")
print(sql("""select 'films dokweb', count(*), count(resume) from films_cnc where source='dokweb';
select 'contacts', count(*), count(distinct film_id) filter (where cardinality(emails)>0) from films_contacts;"""))
