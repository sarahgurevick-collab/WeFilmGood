/**
 * Les métiers de l'orbite « Pro » de l'accueil (GalaxieAccueil). Textes de
 * Sarah. Icônes : tracés de 24 × 24, au trait (Tabler, licence MIT, sauf le
 * clap, dessiné ici).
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
  icone: "M4 20h4L18.5 9.5a2.83 2.83 0 0 0-4-4L4 16v4M13.5 6.5l4 4",
  texte: "Dépose ton projet, participe aux appels à projets de la Maison des Scénaristes…",
};

/** Sur le premier cercle. */
export const TALENTS: MetierAccueil[] = [
  {
    id: "realisateur",
    nom: "Réalisateur",
    couleur: "#f79a52",
    encre: "#2e1300",
    icone: "M4 11h16v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 11l-.7-3.3 15.6-3.4.7 3.3zM8.2 6.7l2.4 2.9M13 5.6l2.5 3",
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
    icone: "M3 17a3 3 0 1 0 6 0a3 3 0 0 0-6 0M13 17a3 3 0 1 0 6 0a3 3 0 0 0-6 0M9 17V4h10v13M9 8h10",
    texte: "Découvre les projets, propose tes MusicPitchs, contacte les équipes…",
  },
  {
    id: "autres",
    nom: "Autres Talents",
    couleur: "#4fd3d1",
    encre: "#04302f",
    icone:
      "M5 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.13a4 4 0 0 1 0 7.75M21 21v-2a4 4 0 0 0-3-3.85",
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
  icone:
    "M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M12 12v.01M3 13a20 20 0 0 0 18 0",
  texte: "Déniche une pépite, un co-producteur avec qui t’associer…",
};

export const METIERS_ACCUEIL = [AUTEUR, ...TALENTS, PRODUCTEUR];

/** La couleur d'un métier, la même partout : sa pastille et son étoile (17/12, Sarah). */
export const couleurDuMetier = (id: string) => METIERS_ACCUEIL.find((m) => m.id === id)?.couleur;
