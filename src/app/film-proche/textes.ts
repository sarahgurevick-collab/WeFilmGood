/**
 * Tous les textes de la page « Film proche », au même endroit : ils sont
 * PROVISOIRES (01/12/2026), à faire valider par Sarah, sauf le titre
 * « Sur la même planète », choisi par elle le 01/12. « Nous vous
 * conseillons ce film » reprend un libellé qu'elle a déjà choisi (01/12).
 */
export const TEXTES = {
  /** Le nom de la page, dans le Menu aussi. */
  titre: "Sur la même planète",
  tresProche: "Très proche",
  moinsProche: "Moins proche",
  motsEnCommun: "Mots en commun",
  nouveau: "Nouveau",
  serie: "série",
  conseille: "Nous vous conseillons ce film",
  aucunFilm: "Ce projet n'a pas encore de mots-clés : aucun film ne peut lui être rapproché.",
  /** Sans adhésion : « 14 films proches de ce projet ». */
  filmsProches: (n: number) => `${n} film${n > 1 ? "s" : ""} proche${n > 1 ? "s" : ""} de ce projet`,
  adherer: "Adhérer",
} as const;
