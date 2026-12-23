#!/usr/bin/env node
// Titres d'origine des films et séries repris de TMDB (23/12/2026, Sarah :
// « HEREDITARY (Ari Aster, 2018) Il semble manquer » — il était là, sous son
// titre français « Hérédité » ; « Oui, fais-le »). La recherche par titre ne
// connaissait que le titre français.
//
//   docker exec supabase-db psql -U postgres -At -F$'\t' -c "select id, tmdb_id, source from films_cnc where tmdb_id is not null order by id" > a-chercher.tsv
//   node scripts/recuperer-titres-origine-tmdb.mjs a-chercher.tsv titres.tsv
//
// Sortie : id <tab> titre d'origine <tab> titre anglais. Les séries (source
// tmdb-serie) ont leur numéro dans brut->tmdb : coalesce(tmdb_id::text, brut->>'tmdb').
// Se relance sans risque : les lignes déjà
// dans la sortie sont sautées. Clé : TMDB_READ_TOKEN dans .env.local.
import { appendFileSync, existsSync, readFileSync } from "node:fs";

const [entree, sortie] = process.argv.slice(2);
if (!entree || !sortie) { console.error("Il faut la liste à chercher et le fichier de sortie."); process.exit(1); }
const jeton = readFileSync(new URL("../.env.local", import.meta.url), "utf8").match(/^TMDB_READ_TOKEN=(.+)$/m)[1].trim();
const faits = new Set(existsSync(sortie) ? readFileSync(sortie, "utf8").split("\n").map((l) => l.split("\t")[0]) : []);
const lignes = readFileSync(entree, "utf8").split("\n").filter(Boolean).map((l) => l.split("\t")).filter(([id]) => !faits.has(id));

async function tmdb(chemin) {
  for (let essai = 0; ; essai++) {
    const r = await fetch(`https://api.themoviedb.org/3${chemin}`, { headers: { Authorization: `Bearer ${jeton}` } });
    if (r.ok) return r.json();
    if (r.status === 404) return null;
    if (essai >= 5) throw new Error(`${r.status} ${chemin}`);
    await new Promise((f) => setTimeout(f, 1500 * (essai + 1)));
  }
}

let n = 0;
for (let i = 0; i < lignes.length; i += 20) {
  const paquet = await Promise.all(
    lignes.slice(i, i + 20).map(async ([id, tmdbId, source]) => {
      const serie = source === "tmdb-serie";
      // En anglais : la même réponse donne le titre d'origine et le titre
      // international (« Two Days, One Night » pour « Deux jours, une nuit »).
      const d = await tmdb(`/${serie ? "tv" : "movie"}/${tmdbId}?language=en-US`);
      const propre = (t) => (t ?? "").replace(/[\t\n\r]+/g, " ").trim();
      return `${id}\t${propre(serie ? d?.original_name : d?.original_title)}\t${propre(serie ? d?.name : d?.title)}`;
    }),
  );
  appendFileSync(sortie, paquet.join("\n") + "\n");
  n += paquet.length;
  if (n % 2000 < 20) console.log(n, "/", lignes.length);
}
console.log("fini :", n);
