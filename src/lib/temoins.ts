/**
 * Ce qu'on montre d'un membre qui témoigne (18/12/2026, Sarah) : son prénom
 * seul et son métier, sur la page « Ils témoignent » et dans la sphère de
 * l'accueil. Le nom de famille ne quitte jamais le serveur : ces fonctions
 * ne servent que dans des pages rendues côté serveur.
 */
export const METIERS_TEMOINS: Record<string, string> = { auteur: "Auteur", producteur: "Producteur", talent: "Talent" };

/**
 * Le prénom est le premier mot du nom, sauf écrit « NOM Prénom » ; il est
 * remis en forme (« JEAN-FRANÇOIS » → « Jean-François »).
 */
export function prenomDe(nom: string | null): string | null {
  const mots = (nom ?? "").trim().split(/\s+/).filter(Boolean);
  if (mots.length === 0) return null;
  const enMajuscules = (m: string) => m.length > 2 && m === m.toUpperCase() && m !== m.toLowerCase();
  const brut = mots.length > 1 && enMajuscules(mots[0]) && !enMajuscules(mots[1]) ? mots[1] : mots[0];
  return brut
    .toLocaleLowerCase("fr-FR")
    .replace(/(^|[-'’])(\p{L})/gu, (_, avant: string, lettre: string) => avant + lettre.toLocaleUpperCase("fr-FR"));
}
