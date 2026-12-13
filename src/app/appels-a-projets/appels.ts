/*
 * Les appels à projets, dans l'ordre des dates limites. Chaque ligne nourrit
 * la frise de la page : logo du festival, date limite en gros, format et
 * événement. Pour un nouvel appel : ajouter une ligne, la frise s'allonge
 * d'elle-même. Les textes de l'appel (modalités, sélection, frais) sont dans
 * page.tsx, derrière le bouton « Appel à projet en cours ».
 */
export type Appel = {
  id: string;
  festival: string;
  /** L'édition visée, affichée après le nom du festival. */
  edition: string;
  format: "Court métrage" | "Long métrage";
  logo: string;
  /** true pour un logo large sur fond transparent (Cannes) : posé dans un
      carré blanc au lieu d'être rogné en rond. */
  logoLarge?: boolean;
  /** Date limite de dépôt, au format AAAA-MM-JJ. */
  dateLimite: string;
  /** Heure limite, si elle est annoncée. */
  heureLimite?: string;
  /** Dernier jour où l'appel reste en couleur sur la frise : la fin du mois du
      festival (mois donnés par Sarah, data/festivals.ts). La date limite peut
      être passée, le festival reste à venir (Sarah, 13/12/2026). */
  finFestival: string;
  /** Ce qui attend les auteurs sélectionnés, en une ligne. */
  evenement: string;
};

export const APPELS: Appel[] = [
  {
    id: "clermont-2027",
    festival: "Clermont-Ferrand",
    edition: "Festival International du Court Métrage, 2027",
    format: "Court métrage",
    logo: "/festivals/clermont-ferrand.jpg",
    // Sarah, 09/11/2026 : « La deadline de Clermont est ce soir minuit ».
    dateLimite: "2026-11-09",
    finFestival: "2027-02-28",
    heureLimite: "23h59 (heure française)",
    evenement: "Rencontres auteurs-producteurs pendant le festival",
  },
  {
    id: "cannes-2027",
    festival: "Festival de Cannes",
    edition: "« Les Pitchs sans frontières », 2027",
    format: "Long métrage",
    logo: "/festivals/marche-du-film.png",
    logoLarge: true,
    dateLimite: "2027-03-10",
    finFestival: "2027-05-31",
    heureLimite: "23h59 (heure française)",
    evenement: "Pitch en direct devant les professionnels au Marché du Film",
  },
  {
    id: "paris-courts-devant-2027",
    festival: "Paris Courts Devant",
    edition: "Appel à pitchs long métrage francophone, 2027",
    format: "Long métrage",
    logo: "/festivals/paris-courts-devant.png",
    dateLimite: "2026-10-26",
    finFestival: "2027-01-31",
    evenement: "Présentation du projet aux professionnels du secteur",
  },
];

const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

/** « 26 octobre 2026 » à partir de « 2026-10-26 », sans dépendre de la
    locale du serveur ni du navigateur (même rendu des deux côtés). */
export function dateEnLettres(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  return `${j === 1 ? "1er" : j} ${MOIS[m - 1]} ${a}`;
}

export function annee(iso: string): string {
  return iso.slice(0, 4);
}
