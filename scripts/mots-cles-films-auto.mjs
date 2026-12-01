#!/usr/bin/env node
// Mots-clés des films NOUVEAUX de la veille du dimanche (Sarah, 01/12/2026),
// posés sans personne : les modèles gratuits d'OpenRouter (les mêmes que
// Mira, src/lib/assistant/modele.ts) lisent le résumé PUBLIC du film et
// appliquent scripts/mots-cles-consignes-films.md. Aucun coût.
//
// Seulement pour les films : les mots-clés des PROJETS restent faits par
// Claude en séance — une fiche projet contient des fiches de lecture
// confidentielles, qui ne partent jamais chez un fournisseur gratuit.
//
//   node scripts/mots-cles-films-auto.mjs <dossier>
//
// Pour chaque lot-N.json du dossier sans resultat-N.json, écrit
// resultat-N.json ([{"id": 123, "mots": [...]}]). Un lot qui échoue est
// laissé sans résultat : il sera repris à la veille suivante.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const dossier = process.argv[2];
if (!dossier) throw new Error("dossier attendu");
const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const cle = env.match(/^OPENROUTER_API_KEY=(.+)$/m)?.[1]?.trim();
if (!cle) throw new Error("OPENROUTER_API_KEY absente de .env.local");
const modeles = [...readFileSync(new URL("../src/lib/assistant/modele.ts", import.meta.url), "utf8").matchAll(/^\s+"([^"]+:free)",/gm)].map((m) => m[1]);
const consignes = readFileSync(new URL("./mots-cles-consignes-films.md", import.meta.url), "utf8");
const PAR_APPEL = 10;

async function demander(films) {
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      models: modeles,
      temperature: 0.2,
      messages: [
        { role: "system", content: `${consignes}\n\nRéponds UNIQUEMENT par le tableau JSON, sans texte autour.` },
        { role: "user", content: JSON.stringify(films) },
      ],
    }),
    signal: AbortSignal.timeout(180000),
  });
  if (!r.ok) throw new Error(`OpenRouter ${r.status}`);
  const texte = (await r.json()).choices?.[0]?.message?.content ?? "";
  const json = texte.slice(texte.indexOf("["), texte.lastIndexOf("]") + 1);
  const liste = JSON.parse(json);
  const attendus = new Set(films.map((f) => f.id));
  if (!Array.isArray(liste) || liste.length !== films.length || !liste.every((x) => attendus.has(Number(x.id)) && Array.isArray(x.mots))) {
    throw new Error("réponse qui ne correspond pas au lot");
  }
  return liste.map((x) => ({
    id: Number(x.id),
    mots: x.mots.map((m) => String(m).trim()).filter((m) => m && m.length <= 60 && m.split(/\s+/).length <= 4).slice(0, 12),
  }));
}

let faits = 0;
let rates = 0;
for (const fichier of readdirSync(dossier).filter((f) => /^lot-\d+\.json$/.test(f)).sort()) {
  const n = fichier.match(/lot-(\d+)/)[1];
  const sortie = path.join(dossier, `resultat-${n}.json`);
  if (existsSync(sortie)) continue;
  const lot = JSON.parse(readFileSync(path.join(dossier, fichier), "utf8"));
  const resultat = [];
  try {
    for (let i = 0; i < lot.length; i += PAR_APPEL) {
      const paquet = lot.slice(i, i + PAR_APPEL);
      let reponse = null;
      for (let essai = 0; essai < 3 && !reponse; essai++) {
        try {
          reponse = await demander(paquet);
        } catch (e) {
          console.error(`lot ${n}, films ${i + 1}-${i + paquet.length}, essai ${essai + 1} : ${e.message}`);
          await new Promise((f) => setTimeout(f, 20000 * (essai + 1)));
        }
      }
      if (!reponse) throw new Error("trois essais sans réponse valable");
      resultat.push(...reponse);
    }
    writeFileSync(sortie, JSON.stringify(resultat));
    faits++;
  } catch (e) {
    rates++;
    console.error(`lot ${n} laissé pour la prochaine veille : ${e.message}`);
  }
}
console.log(JSON.stringify({ lots_faits: faits, lots_rates: rates }));
