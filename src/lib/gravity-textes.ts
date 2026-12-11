/**
 * Tous les textes du soleil du jour et des favoris, au même endroit
 * (12/11/2026). Le crédit s'appelait « Gravity » ; il s'appelle « soleil »
 * depuis le 13/11 (phrases validées par Sarah ce jour-là, une par une).
 * Les noms du code (GRAVITY, gravity_ouvertures…) n'ont pas changé.
 */
export const GRAVITY = {
  /** Le bouton, pour un adhérent qui a encore son soleil du jour. */
  bouton: "Ouvrir ce projet avec mon soleil du jour",
  /** Le bouton quand le soleil du jour n'est plus là (ou sans adhésion) mais qu'il reste des soleils achetés (16/11, à valider). */
  boutonPack: "Ouvrir ce projet avec un soleil de mon pack",
  /** Sous le bouton : ce que l'ouverture donne (mots du pricing : videopitch, contact des Talents). */
  ceQuiSOuvre: "Le StoryPitch s’ouvre, tu vois l’équipe et tu peux contacter ses Talents.",
  /** Adhérent, soleil du jour déjà dépensé sur un autre projet. */
  dejaUtilise: "Tu as déjà utilisé ton soleil du jour. Un nouveau soleil t’attend demain.",
  /** À la suite, en lien vers /adhesion (Sarah, 12/11 : dire à l'adhérent qu'il peut acheter un Pack à tarif préférentiel). */
  packAdherent: "Pour ouvrir d’autres projets dès aujourd’hui, le Pack Soleils est à tarif préférentiel pour les adhérents.",
  /** Sans adhésion (Sarah, 12/11 : ajouter le Pack Soleils, qu'un non-adhérent peut acheter). */
  sansAdhesion: "Pour ouvrir ce projet, tu as besoin d’une adhésion ou d’un Pack Soleils.",
  /** Profil d'un talent (16/11, à valider) : l'ouvrir avec un soleil, depuis la recherche de Talents. */
  boutonProfil: "Ouvrir ce profil avec mon soleil du jour",
  boutonProfilPack: "Ouvrir ce profil avec un soleil de mon pack",
  profilCeQuiSOuvre: "Son nom et sa photo apparaissent, et tu peux lui écrire.",
  profilSansSoleil: "Pour ouvrir ce profil et contacter ce talent, il te faut un soleil.",
  /** Projet déjà ouvert : suivi de la date. */
  ouvertLe: "Projet ouvert le",
  /** Bulle de l'enveloppe barrée, pour un adhérent qui n'a pas ouvert le projet. */
  enveloppe: "Pour contacter ce talent, ouvre ce projet avec ton soleil.",
  /** La couverture de la fiche projet (06/12, Sarah, validés sur la maquette). */
  couverture: {
    ouvrirAvec: "Ouvrir avec",
    plusDeSoleils: "+ de soleils",
    packsSoleils: "Packs soleils",
    revientDemain: "Ton soleil du jour revient demain.",
    ilTeFautUnSoleil: "Pour ouvrir ce projet, il te faut un soleil.",
  },
  /** La fenêtre d'achat ouverte depuis la couverture (06/12, Sarah : « Oui, valide »). */
  achat: {
    titre: "Pack Soleils",
    acheter: "Acheter",
    avantDePayer: "Avant de payer",
    sansAdhesion: "sans adhésion",
    avecAdhesion: "avec l’adhésion (7 € par mois pendant 12 mois), et un soleil offert chaque jour",
    adhererEtPrendre: "Adhérer et prendre le pack",
    continuerSans: (prix: number) => `Continuer sans adhérer, ${prix} €`,
  },
  favoris: {
    titre: "Mes favoris",
    lien: "Mes favoris",
    ajouter: "Mettre de côté",
    retirer: "Retirer de mes favoris",
    ouverts: "Projets ouverts",
    /** Les profils ouverts avec un soleil (16/11, à valider). */
    talentsOuverts: "Talents ouverts",
    deCote: "Projets mis de côté",
    aucunOuvert: "Tu n’as pas encore ouvert de projet.",
    aucunDeCote: "Tu n’as mis aucun projet de côté.",
  },
} as const;

/** Ce qui reste des soleils achetés ou cagnottés (11/12, Sarah : « Il reste 2 soleils dans ta cagnotte » — « pack » = ce qu'on achète). */
export function soleilsRestants(n: number) {
  return n > 1 ? `Il reste ${n} soleils dans ta cagnotte.` : "Il reste 1 soleil dans ta cagnotte.";
}
