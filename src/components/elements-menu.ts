/** La liste du « Menu » : la même sur la bande blanche (EnTeteAnime) et sur
    la barre noire (MenuBarre, 24/11). */
export const ELEMENTS_MENU: { label: string; href: string; special?: boolean }[] = [
  // En tête, les deux éléments vivants du site (Sarah, 24/10 : « tout le
  // reste sont des informations dormantes »). « Ciné » reste fixe en rouge
  // WeFilmGood, la suite du mot suit la même horloge que le logo — les
  // trois couleurs des engagements, Planet, Humanity, Education. Un
  // battement sur quatre, les deux mots sont au rouge : la fusion.
  { label: "CinéCrush", href: "/cinecrush", special: true },
  { label: "CinéMatch", href: "/cinematch", special: true },
  { label: "Adhésion", href: "/adhesion" },
  { label: "Nos appels à projets", href: "/appels-a-projets" },
  { label: "ScenarioLabs", href: "/scenariolab" },
  { label: "Maison des Scénaristes", href: "/association" },
  { label: "Masterclass", href: "/masterclass" },
  { label: "Ils parlent de nous", href: "/presse" },
  { label: "Notre histoire", href: "/notre-histoire" },
  { label: "Témoignages", href: "/temoignages" },
  { label: "Tutoriels", href: "/tutoriels" },
];

/** « Film proche » (01/12/2026) : seulement pour qui a un projet, juste après les deux éléments vivants. Libellé provisoire. */
export const FILM_PROCHE: { label: string; href: string; special?: boolean } = { label: "Sur la même planète", href: "/film-proche" };
/** Lu par les lecteurs d'écran à côté de la pastille. */
export const FILM_PROCHE_NOUVEAU = "nouveau film proche";

export function elementsDuMenu(avecFilmProche: boolean) {
  return avecFilmProche ? [...ELEMENTS_MENU.slice(0, 2), FILM_PROCHE, ...ELEMENTS_MENU.slice(2)] : ELEMENTS_MENU;
}
