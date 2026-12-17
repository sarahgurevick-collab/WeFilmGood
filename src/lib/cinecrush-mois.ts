/**
 * Le mois du CinéCrush (17/12/2026, Sarah : « entre les quatre du mois (pas
 * cinq) ») : un projet par semaine, les quatre premiers dimanches du mois ;
 * un cinquième dimanche n'en a pas. Les étoiles se dévoilent le dimanche qui
 * suit la quatrième semaine. Les mêmes règles sont dans la base (0482).
 * Les dates sont des dimanches, au format AAAA-MM-JJ.
 */

const jour = (iso: string) => Number(iso.slice(8, 10));

/** Un cinquième dimanche : pas de projet cette semaine-là. */
export const sansProjet = (dimanche: string) => jour(dimanche) > 28;

/** 1 à 4 : la place de la semaine dans son mois (5 pour un cinquième dimanche). */
export const rangDansLeMois = (dimanche: string) => Math.ceil(jour(dimanche) / 7);

export const moisDe = (iso: string) => iso.slice(0, 7);

/** Le quatrième dimanche du mois « AAAA-MM ». */
export function quatriemeDimanche(mois: string): string {
  const premier = new Date(`${mois}-01T12:00:00Z`);
  const n = 1 + ((7 - premier.getUTCDay()) % 7) + 21;
  return `${mois}-${String(n).padStart(2, "0")}`;
}

/** La quatrième semaine du mois est finie : les étoiles se comparent. */
export const moisFini = (mois: string, dimancheEnCours: string) => dimancheEnCours > quatriemeDimanche(mois);

export const nomDuMois = (mois: string) =>
  new Date(`${mois}-15T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
