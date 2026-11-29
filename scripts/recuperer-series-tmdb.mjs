#!/usr/bin/env node
// Séries pour « Films proches » (demande de Sarah, 29/11/2026 : « c'est ce
// qui est le plus porteur en ce moment », séries internationales) : récupère
// sur TMDB les séries les plus vues et les mieux notées, de tous pays (une
// part réservée aux séries non anglophones), avec résumé, créateurs, pays,
// nombre de saisons. Écrit un fichier JSON hors du dépôt.
//
//   node scripts/recuperer-series-tmdb.mjs <sortie.json> [combien=4000]
//
// Écartées : talk-shows, journaux, télé-réalité, feuilletons quotidiens
// (genres TMDB 10767, 10763, 10764, 10766) — pas d'histoire à rapprocher.
// Clé : TMDB_READ_TOKEN dans .env.local (usage gratuit non commercial).
import { readFileSync, writeFileSync } from "node:fs";

const [sortie, combienTxt = "4000"] = process.argv.slice(2);
const combien = Number(combienTxt);
const jeton = readFileSync(new URL("../.env.local", import.meta.url), "utf8").match(/^TMDB_READ_TOKEN=(.+)$/m)[1].trim();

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

const EXCLUS = new Set([10767, 10763, 10764, 10766]);
const sans = "without_genres=10767|10763|10764|10766&language=fr-FR";
const listes = [
  { tri: `sort_by=vote_count.desc&vote_count.gte=100&${sans}`, pages: 150 },
  { tri: `sort_by=vote_average.desc&vote_count.gte=200&${sans}`, pages: 100 },
  // deux listes sur quatre hors anglais : les plus vues, puis les mieux notées
  { tri: `sort_by=vote_count.desc&vote_count.gte=20&without_original_language=en&${sans}`, pages: 150 },
  { tri: `sort_by=vote_average.desc&vote_count.gte=50&without_original_language=en&${sans}`, pages: 100 },
  // les séries françaises ont peu de votes sur TMDB : une liste à part
  { tri: `sort_by=vote_count.desc&vote_count.gte=5&with_origin_country=FR&${sans}`, pages: 40 },
];
const rangs = [];
for (const l of listes) {
  const pages = await parPaquets(Array.from({ length: l.pages }, (_, i) => i + 1), 10, (p) => tmdb(`/discover/tv?${l.tri}&page=${p}`));
  rangs.push(pages.flatMap((p) => p?.results ?? []));
  console.error(`liste : ${rangs.at(-1).length} séries`);
}
// une de chaque liste tour à tour
const retenus = new Map();
for (let i = 0; retenus.size < combien * 1.15 && rangs.some((r) => i < r.length); i++) {
  for (const r of rangs) {
    const s = r[i];
    if (!s || retenus.has(s.id)) continue;
    if ((s.genre_ids ?? []).some((g) => EXCLUS.has(g))) continue;
    retenus.set(s.id, s);
  }
}
console.error(`${retenus.size} séries candidates, détails en cours…`);

const GENRES = { 99: "documentaire", 16: "animation" };
const series = await parPaquets([...retenus.values()], 12, async (s) => {
  const d = await tmdb(`/tv/${s.id}?language=fr-FR`);
  if (!d) return null;
  let resume = (d.overview || s.overview || "").trim();
  let langue = "fr";
  if (resume.length < 80) {
    const en = await tmdb(`/tv/${s.id}?language=en-US`);
    resume = (en?.overview || "").trim();
    langue = "en";
  }
  if (resume.length < 80) return null;
  const pays = [...new Set([...(d.origin_country ?? []), ...(d.production_countries ?? []).map((p) => p.iso_3166_1)])];
  return {
    tmdb: s.id,
    titre: d.name,
    titre_original: d.original_name,
    langue: d.original_language,
    annee: Number((d.first_air_date || "").slice(0, 4)) || null,
    annee_fin: Number((d.last_air_date || "").slice(0, 4)) || null,
    createurs: (d.created_by ?? []).map((c) => c.name).join(", ") || null,
    pays: pays.join(", ") || null,
    genre: (d.genres ?? []).map((g) => GENRES[g.id]).find(Boolean) ?? "fiction",
    genres_tmdb: (d.genres ?? []).map((g) => g.name),
    saisons: d.number_of_seasons ?? null,
    episodes: d.number_of_episodes ?? null,
    chaines: (d.networks ?? []).map((n) => n.name),
    statut: d.status ?? null,
    resume,
    langue_resume: langue,
    votes: d.vote_count,
    note: d.vote_average,
  };
});
const bons = series.filter(Boolean).slice(0, combien);
writeFileSync(sortie, JSON.stringify(bons, null, 0));
console.error(`${bons.length} séries écrites dans ${sortie}`);
