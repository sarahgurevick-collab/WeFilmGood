"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { compterAvec, type DecompteRecherche } from "./compter";

export type ExempleRecherche = DecompteRecherche & { mot: string };

/**
 * Les mots que le champ de recherche de l'accueil tape tout seul, pour
 * montrer quoi chercher (01/12, Sarah : « les talents ne savent pas quoi
 * mettre »). Choisis parce qu'ils donnent beaucoup de résultats dans les
 * trois familles ; on évite les mots trop courts (« mer », « île »), que
 * la recherche retrouve à l'intérieur d'autres mots.
 */
const MOTS = [
  "animaux",
  "vengeance",
  "musique",
  "guerre",
  "voyage",
  "secret",
  "danse",
  "journaliste",
  "forêt",
  "fantôme",
  "policier",
  "montagne",
];

/** Les nombres sont recalculés deux fois par jour. */
const DUREE = 12 * 60 * 60 * 1000;

let cache: { le: number; exemples: ExempleRecherche[] } | null = null;
let calcul: Promise<void> | null = null;

async function calculer() {
  const supabase = createAdminClient();
  if (!supabase) return;
  const exemples: ExempleRecherche[] = [];
  // L'un après l'autre : rien ne presse, et la base n'est pas bousculée.
  for (const mot of MOTS) {
    const d = await compterAvec(supabase, mot).catch(() => null);
    if (d && d.projets > 0) exemples.push({ mot, ...d });
  }
  if (exemples.length) cache = { le: Date.now(), exemples };
}

/**
 * Les exemples et leurs nombres, déjà comptés : l'affichage est immédiat.
 *
 * Ne fait jamais attendre : si les nombres ne sont pas encore prêts (au
 * redémarrage du site), le calcul part en arrière-plan et la liste
 * revient vide ; le champ redemande un peu plus tard.
 */
export async function exemplesDeRecherche(): Promise<ExempleRecherche[]> {
  if ((!cache || Date.now() - cache.le > DUREE) && !calcul) {
    calcul = calculer()
      .catch(() => {})
      .finally(() => {
        calcul = null;
      });
  }
  return cache?.exemples ?? [];
}
