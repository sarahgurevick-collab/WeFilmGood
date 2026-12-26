import { CINECRUSH_MONTRE, CINEFAN_MONTRE } from "@/lib/cinecrush-ouvert";

/** La liste du « Menu » : la même sur la bande blanche (EnTeteAnime) et sur
    la barre noire (MenuBarre, 24/11). */
export const ELEMENTS_MENU: { label: string; href: string; special?: boolean }[] = [
  // En tête, les deux éléments vivants du site (Sarah, 24/10 : « tout le
  // reste sont des informations dormantes »). « Ciné » reste fixe en rouge
  // WeFilmGood, la suite du mot suit la même horloge que le logo — les
  // trois couleurs des engagements, Planet, Humanity, Education. Un
  // battement sur quatre, les deux mots sont au rouge : la fusion.
  { label: "CinéCrush", href: "/cinecrush", special: true },
  { label: "CinéVibe", href: "/cinevibe", special: true },
  // La page des avis (26/12/2026, Sarah : « depuis l'accueil et le Menu ») ;
  // son libellé est le titre de la page. Absente tant que CINEFAN_MONTRE est faux.
  { label: "CinéFan", href: "/cinefan" },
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

/** Le Menu de la bande blanche (accueil, visiteurs) : sans les Tutoriels,
    réservés au Menu du membre connecté (15/12/2026, Sarah). */
export function elementsDeLAccueil(avecFilmProche: boolean) {
  return elementsDuMenu(avecFilmProche).filter((el) => el.href !== "/tutoriels");
}

export function elementsDuMenu(avecFilmProche: boolean) {
  // CinéCrush fermé (12/12, Sarah) : sa ligne sort du Menu (cinecrush-ouvert.ts).
  const base = ELEMENTS_MENU.filter(
    (el) => (CINECRUSH_MONTRE || el.href !== "/cinecrush") && (CINEFAN_MONTRE || el.href !== "/cinefan"),
  );
  const vivants = base.filter((el) => el.special).length;
  return avecFilmProche ? [...base.slice(0, vivants), FILM_PROCHE, ...base.slice(vivants)] : base;
}

/**
 * Le bouton unique de la barre noire d'un membre connecté (02/12/2026,
 * Sarah) : son profil d'abord, puis le Menu. Quatre lignes n'y sont plus,
 * « en doublon » avec le Menu de l'accueil où elles restent : la Maison des
 * Scénaristes, Ils parlent de nous, Tutoriels (un bouton les indique déjà
 * sur les pages) et Témoignages (« on verra plus tard comment proposer
 * d'en mettre un »).
 */
export const MENU_DU_MEMBRE: { label: string; href: string }[] = [
  { label: "Mon profil", href: "/profil" },
  { label: "Paramètres du profil", href: "/profil/parametres" },
];
// Les Tutoriels reviennent dans le Menu du membre connecté (15/12/2026,
// Sarah : « peux tu mettre les tutos dans le menu interieur, c'est à dire
// une fois connecté. Les enlever de la home page »).
const HORS_BARRE_MEMBRE = ["/association", "/presse", "/temoignages"];

/** Qui a un soleil dans sa barre (adhérent, ou Pack en cours : « adherent »
    ici) n'a plus la ligne « Adhésion » (02/12, Sarah) : le soleil ouvre un
    récapitulatif (/favoris) qui y mène. Sans soleil, la ligne est là. */
export function elementsDeLaBarre(avecFilmProche: boolean, membre: boolean, adherent = false) {
  const tous = elementsDuMenu(avecFilmProche);
  if (!membre) return tous;
  return tous.filter((el) => !HORS_BARRE_MEMBRE.includes(el.href) && !(adherent && el.href === "/adhesion"));
}
