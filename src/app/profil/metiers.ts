/**
 * Les métiers proposés en bloc 2 (« Votre parcours ») dépendent de la
 * catégorie choisie en bloc 1 : un auteur voit les quatre métiers
 * d'écriture (plus réalisateur, producteur, compositeur et comédien), un producteur ou un autre talent voit les métiers du
 * plateau et de la fabrication.
 */

// Réalisateur et producteur en plus : « ils sont importants même en
// seconde position » (Sarah, 25/10/2026). Compositeur et comédien aussi,
// à la suite (Sarah, 28/11/2026).
export const METIERS_AUTEUR = [
  "scenariste",
  "romancier",
  "auteur_theatre",
  "auteur_bd",
  "realisateur",
  "producteur",
  "compositeur",
  "comedien",
];

export const METIERS_AUTRES = [
  // Un producteur ou un autre talent peut aussi écrire (Sarah, 10/10/2026).
  "scenariste",
  "producteur",
  "realisateur",
  "compositeur",
  "comedien",
  "sound_designer",
  "monteur",
  "directeur_photo",
  "chef_decorateur",
  "sfx_digitaux",
  "animateur_2d_3d",
  "distributeur",
];

/**
 * Une seule liste pour tout le monde depuis le 06/12/2026 (Sarah : « un
 * auteur peut aussi être réalisateur, monteur », « les 15 pour tout le
 * monde »). Les six métiers principaux d'abord, visibles ; les neuf autres
 * se déroulent sous « Un autre métier ».
 */
export const METIERS_PRINCIPAUX = ["scenariste", "romancier", "realisateur", "producteur", "compositeur", "comedien"];
export const METIERS_SECONDAIRES = [
  "auteur_theatre",
  "auteur_bd",
  "documentaire",
  "podcast_audio",
  "jeux_video",
  "sound_designer",
  "monteur",
  "directeur_photo",
  "chef_decorateur",
  "sfx_digitaux",
  "animateur_2d_3d",
  "distributeur",
];
export const METIERS_TOUS = [...METIERS_PRINCIPAUX, ...METIERS_SECONDAIRES];

/**
 * « Je suis… » : un seul choix, celui que l'équipe vérifie (22/12/2026,
 * Sarah : « un 1er métier que je vérifie, et les autres ne sont pas
 * vérifiés »). Auteur et Producteur sont des catégories ; un talent choisit
 * son premier métier, parmi les trois de l'accueil ou, sous « Autre
 * métier », parmi les neuf autres.
 */
export const METIERS_JE_SUIS = ["realisateur", "comedien", "compositeur"];
/**
 * « Auteur » ouvre ses quatre métiers d'écriture (22/12/2026, Sarah :
 * « Auteur, peut ouvrir, scenariste, romancier, auteur de BD, auteur de
 * theatre »). Ils se cochent à plusieurs, sans vérification, et ne sont
 * donc plus proposés sous « Autre métier ».
 */
// Liste et ordre de Sarah (23/12/2026) ; on en coche aucun, un ou plusieurs.
export const METIERS_D_AUTEUR = ["scenariste", "romancier", "auteur_bd", "documentaire", "auteur_theatre", "podcast_audio", "jeux_video"];
export const METIERS_AUTRE_METIER = METIERS_SECONDAIRES.filter((m) => !METIERS_D_AUTEUR.includes(m));
export const METIERS_PREMIERS = [...METIERS_JE_SUIS, ...METIERS_AUTRE_METIER];

export function metiersPourCategorie(category: string | null | undefined): string[] {
  if (category === "auteur" || category === "producteur" || category === "talent") return METIERS_TOUS;
  return [];
}

/**
 * La question « Avez-vous un agent ? » ne concerne que les auteurs, les
 * comédiens, les réalisateurs et les compositeurs (Sarah, 10/10/2026) :
 * les quatre métiers qui ont un agent, et les plus importants. Pas un
 * producteur.
 */
const METIERS_AVEC_AGENT = new Set(["comedien", "realisateur", "compositeur"]);
export function questionAgentConcernee(
  category: string | null | undefined,
  roles: { role_slug: string }[] | null | undefined,
): boolean {
  return category === "auteur" || (roles ?? []).some((r) => METIERS_AVEC_AGENT.has(r.role_slug));
}
