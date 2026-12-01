#!/usr/bin/env node
// La veille du dimanche (Sarah, 01/12/2026) : les films et séries NOUVEAUX,
// pour la page « Film proche » des auteurs. Trois listes TMDB, sur les
// derniers jours :
//   - les films sortis en salle en France ;
//   - les films arrivés sur une plateforme par abonnement en France ;
//   - les séries nouvelles disponibles sur une plateforme en France.
// Seules les œuvres absentes de la base (films_cnc) y sont ajoutées, avec
// leur résumé français ; rien n'est jamais supprimé ni modifié. Le script
// prépare ensuite les lots de mots-clés de tout ce qui n'en a pas encore.
//
//   node scripts/veille-films-nouveaux.mjs [jours=10] [dossier]
//
// dossier (par défaut ~/imports/veille-films/AAAA-MM-JJ) reçoit lot-N.json
// (40 œuvres par lot, forme de scripts/mots-cles-consignes-films.md). Suite :
// un sous-agent par lot écrit resultat-N.json, puis
//   python3 scripts/poser-mots-cles-films.py <dossier>
//   docker exec supabase-db psql -U postgres -d postgres -c "select calculer_tous_les_films_proches()"
// Clé : TMDB_READ_TOKEN dans .env.local (usage gratuit non commercial).
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const jours = Number(process.argv[2] ?? 10);
const aujourdhui = new Date().toISOString().slice(0, 10);
const debut = new Date(Date.now() - jours * 86400000).toISOString().slice(0, 10);
const dossier = process.argv[3] ?? path.join(homedir(), "imports", "veille-films", aujourdhui);
const jeton = readFileSync(new URL("../.env.local", import.meta.url), "utf8").match(/^TMDB_READ_TOKEN=(.+)$/m)[1].trim();
const PAGES = 15; // 300 œuvres par liste au plus
const TAILLE_LOT = 40;

async function tmdb(chemin) {
  for (let essai = 0; ; essai++) {
    const r = await fetch(`https://api.themoviedb.org/3${chemin}`, { headers: { Authorization: `Bearer ${jeton}` } });
    if (r.ok) return r.json();
    if (r.status === 404) return null;
    if (essai >= 5) throw new Error(`${r.status} ${chemin}`);
    await new Promise((f) => setTimeout(f, 1500 * (essai + 1)));
  }
}
async function parPaquets(liste, taille, fn) {
  const res = [];
  for (let i = 0; i < liste.length; i += taille) res.push(...(await Promise.all(liste.slice(i, i + taille).map(fn))));
  return res;
}
async function liste(chemin) {
  const premiere = await tmdb(`${chemin}&page=1`);
  const pages = Math.min(premiere?.total_pages ?? 1, PAGES);
  const suite = await parPaquets(Array.from({ length: pages - 1 }, (_, i) => i + 2), 5, (p) => tmdb(`${chemin}&page=${p}`));
  return [premiere, ...suite].flatMap((p) => p?.results ?? []);
}
function psql(sql) {
  return execFileSync("docker", ["exec", "-i", "supabase-db", "psql", "-U", "postgres", "-d", "postgres", "-At", "-v", "ON_ERROR_STOP=1"], {
    input: sql,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
}
const ARTICLES = new Set(["le", "la", "les", "l", "un", "une", "des", "the", "il", "el", "las", "los", "das", "der", "die", "ein", "eine"]);
function normaliser(t) {
  const m = String(t ?? "")
    .replace(/œ/gi, "oe").replace(/æ/gi, "ae").replace(/&/g, " et ")
    .normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim().split(" ");
  if (m.length > 1 && ARTICLES.has(m[0])) m.shift();
  return m.join(" ");
}

// 1. Les trois listes.
const fenetre = (champ) => `${champ}.gte=${debut}&${champ}.lte=${aujourdhui}`;
const [salle, plateformeFilms, plateformeSeries] = await Promise.all([
  liste(`/discover/movie?language=fr-FR&region=FR&with_release_type=2|3&${fenetre("release_date")}&sort_by=popularity.desc`),
  liste(`/discover/movie?language=fr-FR&region=FR&with_release_type=4&${fenetre("release_date")}&watch_region=FR&with_watch_monetization_types=flatrate&sort_by=popularity.desc`),
  liste(`/discover/tv?language=fr-FR&${fenetre("first_air_date")}&watch_region=FR&with_watch_monetization_types=flatrate&sort_by=popularity.desc`),
]);
console.error(`TMDB du ${debut} au ${aujourdhui} : ${salle.length} films en salle, ${plateformeFilms.length} films sur plateforme, ${plateformeSeries.length} séries`);

// 2. Ce que la base a déjà.
const dejaFilms = new Set(psql("select tmdb_id from films_cnc where tmdb_id is not null").split("\n").filter(Boolean).map(Number));
const dejaSeries = new Set(psql("select brut->>'tmdb' from films_cnc where source = 'tmdb-serie'").split("\n").filter(Boolean).map(Number));

const candidatsFilms = new Map();
for (const [ou, l] of [["salle", salle], ["plateforme", plateformeFilms]]) {
  for (const f of l) {
    if (dejaFilms.has(f.id) || candidatsFilms.has(f.id) || f.adult) continue;
    if ((f.overview ?? "").trim().length < 80) continue; // sans résumé français, pas de mots-clés possibles
    candidatsFilms.set(f.id, { ...f, ou });
  }
}
// Ni journaux, ni télé-réalité, ni feuilletons quotidiens, ni talk-shows (comme le 29/11).
const HORS_SERIES = new Set([10763, 10764, 10766, 10767]);
const candidatsSeries = plateformeSeries.filter(
  (s) => !dejaSeries.has(s.id) && (s.overview ?? "").trim().length >= 80 && !(s.genre_ids ?? []).some((g) => HORS_SERIES.has(g)),
);

// 3. Le détail de chaque œuvre nouvelle.
const GENRES = { 99: "documentaire", 16: "animation" };
const films = (
  await parPaquets([...candidatsFilms.values()], 10, async (f) => {
    const d = await tmdb(`/movie/${f.id}?language=fr-FR&append_to_response=credits`);
    if (!d) return null;
    return {
      source: "tmdb",
      tmdb_id: f.id,
      titre: d.title,
      norm: normaliser(d.title),
      realisateur: (d.credits?.crew ?? []).filter((c) => c.job === "Director").map((c) => c.name).join(", ") || null,
      genre: (d.genres ?? []).map((g) => GENRES[g.id]).find(Boolean) ?? "fiction",
      annee: Number((d.release_date || f.release_date || "").slice(0, 4)) || null,
      resume: (d.overview || f.overview).trim(),
      pays: (d.production_countries ?? []).map((p) => p.iso_3166_1).join(", ") || null,
      lien: null,
      affiche: d.poster_path ?? "",
      brut: {
        note: d.vote_average, duree: d.runtime || null, votes: d.vote_count, langue: d.original_language,
        genres_tmdb: (d.genres ?? []).map((g) => g.name), titre_original: d.original_title,
        veille: aujourdhui, disponible: f.ou,
      },
    };
  })
).filter(Boolean);
const series = (
  await parPaquets(candidatsSeries, 10, async (s) => {
    const d = await tmdb(`/tv/${s.id}?language=fr-FR`);
    if (!d) return null;
    return {
      source: "tmdb-serie",
      tmdb_id: null, // jamais dans tmdb_id : séries et films ont chacun leur numérotation
      titre: d.name,
      norm: normaliser(d.name),
      realisateur: (d.created_by ?? []).map((c) => c.name).join(", ") || null,
      genre: (d.genres ?? []).map((g) => GENRES[g.id]).find(Boolean) ?? "fiction",
      annee: Number((d.first_air_date || "").slice(0, 4)) || null,
      resume: (d.overview || s.overview).trim(),
      pays: (d.origin_country ?? []).join(", ") || null,
      lien: `https://www.themoviedb.org/tv/${s.id}?language=fr`,
      affiche: d.poster_path ?? "",
      brut: {
        note: d.vote_average, tmdb: s.id, votes: d.vote_count, langue: d.original_language, statut: d.status,
        chaines: (d.networks ?? []).map((n) => n.name), saisons: d.number_of_seasons, episodes: d.number_of_episodes,
        annee_fin: null, genres_tmdb: (d.genres ?? []).map((g) => g.name), langue_resume: "fr",
        titre_original: d.original_name, veille: aujourdhui, disponible: "plateforme",
      },
    };
  })
).filter(Boolean);

// 4. L'ajout : seulement ce qui est absent (revérifié dans la requête).
const nouveaux = [...films, ...series];
if (nouveaux.length > 0) {
  const ajoutes = psql(`
    with j as (select jsonb_array_elements($J$${JSON.stringify(nouveaux)}$J$::jsonb) as j), a as (
      insert into films_cnc (titre, titre_affiche, titre_normalise, realisateur, genre, annee_sortie, resume, pays, lien, tmdb_id, affiche_tmdb, brut, source)
      select j->>'titre', j->>'titre', j->>'norm', j->>'realisateur', j->>'genre', (j->>'annee')::smallint, j->>'resume',
             j->>'pays', j->>'lien', (j->>'tmdb_id')::int, j->>'affiche', j->'brut', j->>'source'
        from j
       where case when j->>'source' = 'tmdb-serie'
                  then not exists (select 1 from films_cnc f where f.source = 'tmdb-serie' and f.brut->>'tmdb' = j->'brut'->>'tmdb')
                  else not exists (select 1 from films_cnc f where f.tmdb_id = (j->>'tmdb_id')::int) end
      returning 1)
    select count(*) from a;`).trim();
  console.error(`${ajoutes} œuvres ajoutées à la base (${films.length} films, ${series.length} séries préparés)`);
} else {
  console.error("Aucune œuvre nouvelle cette semaine.");
}

// 5. Les lots de mots-clés : tout ce qui a un résumé et pas encore de mots (reprise comprise).
const sansMots = JSON.parse(
  psql(`select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'titre', coalesce(f.titre_affiche, f.titre),
                 'annee', f.annee_sortie, 'genre', f.genre, 'resume', f.resume) order by f.id), '[]')
          from films_cnc f
         where f.source in ('tmdb', 'tmdb-serie') and f.brut ? 'veille' and length(coalesce(f.resume, '')) >= 80
           and not exists (select 1 from films_cnc_mots_cles m where m.film_id = f.id);`),
);
mkdirSync(dossier, { recursive: true });
let lots = 0;
for (let i = 0; i < sansMots.length; i += TAILLE_LOT) {
  lots++;
  writeFileSync(path.join(dossier, `lot-${String(lots).padStart(2, "0")}.json`), JSON.stringify(sansMots.slice(i, i + TAILLE_LOT)));
}
console.log(JSON.stringify({ dossier, ajoutes: nouveaux.length, sans_mots: sansMots.length, lots }));
