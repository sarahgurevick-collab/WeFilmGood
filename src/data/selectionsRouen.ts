import type { AnneeSelection } from "./selectionsCannes";

/**
 * Sélection du festival « Regards sur le cinéma du Monde », à Rouen
 * (liste donnée par Sarah le 16/12/2026). Le nom du programme n'est pas
 * connu : « Sélectionnés », le mot déjà employé sur la frise.
 */
export const SELECTIONS_ROUEN: AnneeSelection[] = [
  {
    annee: 2013,
    blocs: [
      {
        titre: "Sélectionnés",
        entrees: [
          "La panoplie du bon dieu - Hassene Belaïd",
          "Ce qui reste - Anne-Sophie Diego",
          "New territories - Fabianny Deschamps",
          "10 octobre - Aymeric Duperray",
          "Gold and green - Seamas McSwiney",
          "Mon improbable amour - Patricia Mortagne",
        ],
      },
    ],
  },
];
