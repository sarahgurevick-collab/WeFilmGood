import "server-only";

import fs from "node:fs";
import path from "node:path";

/**
 * La liste de villes du site (02/01/2027, Sarah : « la liste de villes », « Prévoir
 * une carte du monde ») : les villes du monde de plus de 15 000 habitants et les
 * communes françaises de plus de 1 000, tirées de GeoNames (geonames.org, licence
 * CC BY 4.0). Un lieu garde le libellé choisi (« Annecy, France ») dans sa colonne
 * `ville` ; sa position sur le globe est relue ici, rien n'est rangé en base.
 * Fichier refait par un script : [nom, précision, pays, latitude, longitude,
 * habitants, autres noms].
 */
type Brute = [string, string, string, number, number, number, string[]];
export type Ville = { libelle: string; position: [number, number] };

const pays = new Intl.DisplayNames(["fr"], { type: "region" });
const simple = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[-'’.]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    // « St Malo » se tape aussi « Saint-Malo ».
    .replace(/^st(e?) /, "saint$1 ");

type Fiche = Ville & { cles: string[]; habitants: number };
let fiches: Fiche[] | null = null;
let parLibelle: Map<string, Fiche> | null = null;

function charger() {
  if (fiches && parLibelle) return { fiches, parLibelle };
  const brutes = JSON.parse(fs.readFileSync(path.join(process.cwd(), "src/data/villes.json"), "utf8")) as Brute[];
  fiches = brutes.map(([nom, precision, code, lat, lng, habitants, autres]) => ({
    libelle: `${nom}${precision ? ` (${precision})` : ""}, ${pays.of(code) ?? code}`,
    position: [lat, lng],
    cles: [nom, ...autres].map(simple),
    habitants,
  }));
  parLibelle = new Map(fiches.map((f) => [f.libelle, f]));
  return { fiches, parLibelle };
}

/** Les villes dont le nom commence par ce qui est tapé, les plus peuplées d'abord. */
export function chercherVilles(q: string, limite = 8): string[] {
  const tape = simple(q);
  if (tape.length < 2) return [];
  // La liste est déjà rangée de la plus peuplée à la moins peuplée.
  // D'abord les villes dont le nom même commence ainsi, puis celles qu'on trouve
  // par un autre nom (« Londres » pour London, « Bruxelles » pour Brussels).
  const parNom: string[] = [];
  const parAutreNom: string[] = [];
  for (const f of charger().fiches) {
    if (f.cles[0].startsWith(tape)) {
      parNom.push(f.libelle);
      if (parNom.length >= limite) break;
    } else if (parAutreNom.length < limite && f.cles.some((c) => c.startsWith(tape))) {
      parAutreNom.push(f.libelle);
    }
  }
  return [...parNom, ...parAutreNom].slice(0, limite);
}

/** La position d'une ville de la liste, ou null (ville tapée à la main avant la liste). */
export function positionDeVille(libelle: string | null | undefined): [number, number] | null {
  return (libelle && charger().parLibelle.get(libelle)?.position) || null;
}

export const estUneVilleDeLaListe = (libelle: string) => charger().parLibelle.has(libelle);
