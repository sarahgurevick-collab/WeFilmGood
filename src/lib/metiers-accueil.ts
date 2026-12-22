/**
 * Les métiers de l'orbite « Pro » de l'accueil (GalaxieAccueil). Textes de
 * Sarah. Icônes : tracés de 24 × 24, au trait (Tabler, licence MIT). Le 22/12,
 * Sarah les a renouvelées (« certaines icônes faisaient vieux ») : livre pour
 * l'auteur, viseur pour le réalisateur, onde pour le compositeur, réseau pour
 * les autres talents, fusée pour le producteur (dessinée ici) ; les masques du comédien restent.
 */
export type MetierAccueil = {
  id: string;
  nom: string;
  /** Couleur de la pastille allumée et de la phrase, sur fond noir. */
  couleur: string;
  /** Couleur de l'icône sur la pastille allumée. */
  encre: string;
  icone: string;
  texte: string;
};

/** Au centre. */
export const AUTEUR: MetierAccueil = {
  id: "auteur",
  nom: "Auteur",
  couleur: "#ff4d45",
  encre: "#fff",
  icone: "M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0M3 6v13M12 6v13M21 6v13",
  texte: "Dépose ton projet, participe aux appels à projets de la Maison des Scénaristes…",
};

/** Sur le premier cercle. */
export const TALENTS: MetierAccueil[] = [
  {
    id: "realisateur",
    nom: "Réalisateur",
    couleur: "#f79a52",
    encre: "#2e1300",
    icone: "M4 8V6a2 2 0 0 1 2-2h2M4 16v2a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v2M16 20h2a2 2 0 0 0 2-2v-2M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
    texte: "Trouve un projet à réaliser, compose ton équipe et ton casting…",
  },
  {
    id: "comedien",
    nom: "Comédien",
    // Vert (17/12, Sarah) : la couleur de son étoile sur les ComedyPitchs.
    couleur: "#4fd07c",
    encre: "#06210f",
    icone:
      "M13.192 9h6.616a2 2 0 0 1 1.992 2.183l-.567 6.182a4 4 0 0 1-3.983 3.635h-1.5a4 4 0 0 1-3.983-3.635l-.567-6.182a2 2 0 0 1 1.992-2.183zM15 13h.01M18 13h.01M15 16.5c1 .667 2 .667 3 0M8.632 15.982a4 4 0 0 1-.382.018h-1.5a4 4 0 0 1-3.983-3.635l-.567-6.182a2 2 0 0 1 1.992-2.183h6.616a2 2 0 0 1 2 2M6 8h.01M9 8h.01M6 12c.764-.51 1.528-.63 2.291-.36",
    texte: "Donne vie aux personnages avec ton ComedyPitch, contacte les équipes…",
  },
  {
    id: "compositeur",
    nom: "Compositeur",
    couleur: "#b48cf0",
    encre: "#1c0d33",
    icone: "M21 12h-2c-.894 0-1.662-.857-1.761-2c-.296-3.45-.749-6-2.749-6s-2.5 3.582-2.5 8s-.5 8-2.5 8s-2.452-2.547-2.749-6c-.1-1.147-.867-2-1.763-2H3",
    texte: "Découvre les projets, propose tes MusicPitchs, contacte les équipes…",
  },
  {
    id: "autres",
    nom: "Autres Talents",
    couleur: "#4fd3d1",
    encre: "#04302f",
    icone:
      "M10 19a2 2 0 1 0-4 0a2 2 0 0 0 4 0M18 5a2 2 0 1 0-4 0a2 2 0 0 0 4 0M10 5a2 2 0 1 0-4 0a2 2 0 0 0 4 0M6 12a2 2 0 1 0-4 0a2 2 0 0 0 4 0M18 19a2 2 0 1 0-4 0a2 2 0 0 0 4 0M14 12a2 2 0 1 0-4 0a2 2 0 0 0 4 0M22 12a2 2 0 1 0-4 0a2 2 0 0 0 4 0M6 12h4M14 12h4M15 7l-2 3M9 7l2 3M11 14l-2 3M13 14l2 3",
    texte: "Propose tes talents et tes compétences, contacte les équipes…",
  },
];

/** Seul sur le second cercle, plus lointain. */
export const PRODUCTEUR: MetierAccueil = {
  id: "producteur",
  nom: "Producteur",
  // Or (17/12, Sarah) : un or métal, à part du jaune du soleil (la monnaie)
  // et de l'orange du réalisateur.
  couleur: "#d4af37",
  encre: "#231a00",
  // Fusée droite, hublot, ailerons et flamme (22/12, Sarah : « B, la flamme »),
  // dessinée ici : celle de Tabler, en biais, ne se lisait pas en petit.
  icone: "M12 2c-3 3-4 6-4 10v5h8v-5c0-4-1-7-4-10zM10.4 9.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M8 12.5l-3 3.5v3l3-2M16 12.5l3 3.5v3l-3-2M10.3 17c0 2 1.7 3 1.7 5c0-2 1.7-3 1.7-5",
  texte: "Déniche une pépite, un co-producteur avec qui t’associer…",
};

export const METIERS_ACCUEIL = [AUTEUR, ...TALENTS, PRODUCTEUR];

/** La couleur d'un métier, la même partout : sa pastille et son étoile (17/12, Sarah). */
export const couleurDuMetier = (id: string) => METIERS_ACCUEIL.find((m) => m.id === id)?.couleur;
