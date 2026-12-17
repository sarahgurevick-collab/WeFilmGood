/**
 * L'adresse du site, écrite à un seul endroit (17/12/2026, passage prévu à
 * www.wefilmgood.com). Le jour venu : NEXT_PUBLIC_SITE_URL dans .env.local,
 * puis reconstruire. Voir scripts/PASSAGE-A-WWW.md.
 *
 * Elle sert aux liens des emails, au plan du site, et de secours quand la
 * requête ne dit pas par quelle adresse on est arrivé.
 */
export const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://app.wefilmgood.com";

/** Sans « https:// » : la forme de l'en-tête « host ». */
export const HOTE = new URL(SITE).host;
