/**
 * Les liens d'un talent sur « Bio sans photo » (14/12/2026, Sarah, à propos
 * d'une productrice qui a un site mais plusieurs homonymes sur IMDb : « il
 * faudrait laisser la possibilité de mettre autre chose »). Ils sont rangés
 * là où le talent les aurait mis lui-même :
 * - auteur : IMDb avec ses réseaux, son site dans profiles.website ;
 * - producteur ou autre talent : la référence de « Je suis… » dans
 *   profiles.website (IMDb, Unifrance ou site), un second lien avec ses réseaux.
 */
export type Lien = { nom: "IMDb" | "Unifrance" | "Son site"; url: string };

export const nomDuLien = (url: string): Lien["nom"] =>
  /imdb\.com/i.test(url) ? "IMDb" : /unifrance\.org/i.test(url) ? "Unifrance" : "Son site";

export function liensDuTalent(
  category: string | null,
  website: string | null,
  reseaux: { network: string; url: string }[],
): Lien[] {
  const autre = reseaux.find((r) => r.network === (category === "auteur" ? "imdb" : "site"))?.url;
  return [website, autre]
    .map((u) => (u ?? "").trim())
    .filter((u, i, tous) => u && tous.indexOf(u) === i)
    .map((url) => ({ nom: nomDuLien(url), url }));
}

/** L'adresse collée, mise au propre ; ou ce qui ne va pas. */
export function lireAdresse(saisie: string): { url: string } | { erreur: string } {
  const brut = saisie.trim();
  const illisible = { erreur: "Colle l'adresse complète de la page." };
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(brut) ? brut : `https://${brut}`);
  } catch {
    return illisible;
  }
  const hote = u.hostname.toLowerCase();
  if (/\s/.test(brut) || !/\.[a-z]{2,}$/.test(hote)) return illisible;
  if (/(^|\.)imdb\.com$/.test(hote)) {
    const code = /\b(nm\d{5,})/i.exec(u.pathname)?.[1]?.toLowerCase();
    return code
      ? { url: `https://www.imdb.com/name/${code}/` }
      : { erreur: "Colle l'adresse de sa page IMDb (imdb.com/name/nm…)." };
  }
  if (/(^|\.)(facebook|fb|instagram|linkedin|google)\.[a-z.]+$/.test(hote)) {
    return { erreur: "Seulement une page IMDb, une page Unifrance ou un site internet." };
  }
  return { url: u.toString() };
}
