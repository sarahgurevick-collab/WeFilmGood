/**
 * L'interrupteur du CinéCrush (12/12/2026, Sarah : « Le CinéCrush sera lancé
 * plus tard après avoir fait des tests »). Tant qu'il est à `false`, le
 * CinéCrush ne se montre nulle part aux membres ni aux visiteurs : ni dans
 * le Menu, ni sur les Galaxies, ni dans les
 * tutoriels ; /cinefan ne s'ouvre qu'à l'administration, et /cinecrush ne
 * montre que le message d'attente ci-dessous (16/12), sauf à
 * l'administration, qui continue ses essais. Rien n'est effacé. La page
 * Adhésion, elle, en parle toujours (26/12, Sarah : « Il faut en parler mais
 * juste masquer la page »).
 *
 * Pour le lancer : passer à `true`, puis construire et redémarrer le site.
 * À ce moment-là, dire aussi le vote à Mira (assistant/connaissances.ts et
 * /admin/tchat) : une étoile par personne et par projet pendant sa semaine,
 * votes masqués, les quatre du mois comparés à la fin (17/12).
 */
export const CINECRUSH_OUVERT = false;

/**
 * La page se montre avant le lancement (26/12/2026, Sarah : « Remets le
 * CinéCrush dans le Menu. Rend la page visible partout où elle doit l'être.
 * On termine le design today. Même si c'est avec de faux exemples »). Tant
 * que `CINECRUSH_OUVERT` est faux et celui-ci vrai : le CinéCrush est dans le
 * Menu et les tutoriels (pas le rappel des Galaxies, retiré le soir même), et
 * tout membre connecté voit
 * la page avec le faux projet « Coming Soon ». Restent fermés jusqu'au
 * lancement : les vrais projets, le ComedyPitch et le MusicPitch du
 * CinéCrush, la page /cinefan, le projet de l'accueil. Repasser à `false`
 * pour tout cacher de nouveau.
 */
export const CINECRUSH_VISIBLE = true;

/** Le CinéCrush se montre-t-il dans le site (Menu, tutoriels, page) ? */
export const CINECRUSH_MONTRE = CINECRUSH_OUVERT || CINECRUSH_VISIBLE;

/**
 * Les arcs du récapitulatif sur la page CinéCrush du VISITEUR (27/12/2026,
 * Sarah : « Oui, pars sur la page unique » — la page /cinefan n'existe plus).
 * Ils se montrent d'eux-mêmes au lancement (`CINECRUSH_OUVERT`). Avant, la
 * semaine de « Coming Soon » n'a presque rien à récapituler : passer ceci à
 * `true` seulement si Sarah veut les montrer quand même. L'administration les
 * voit dès maintenant avec /cinecrush?apercu=lancement (et &exemple=1 pour
 * des nombres fictifs).
 */
export const ARCS_AVANT_LANCEMENT = false;

/** Le visiteur voit-il les arcs du récapitulatif sur la page CinéCrush ? */
export const ARCS_VISITEUR = CINECRUSH_OUVERT || ARCS_AVANT_LANCEMENT;

/**
 * Le message de /cinecrush avant le lancement (16/12/2026, Sarah : « Je vais
 * écrire un message et donner une date de démarrage en 2027 »). Un paragraphe
 * par ligne. En attendant son texte : sa phrase du rond central de l'accueil.
 */
// Texte de Sarah du 26/12/2026 (« Première édition prévue mi-janvier »). Deux
// retouches d'orthographe seulement : « CinéCrush » et « Cinémas » avec leur
// accent, comme partout sur le site. Avant : sa phrase du rond central,
// « Bientôt, vote pour le CinéCrush de la semaine ».
export const CINECRUSH_MESSAGE_ATTENTE = [
  "Le CinéCrush reprend le principe du vote du public pour le film qu'il aimerait voir porté à l'écran testé lors des dernières éditions du Festival des Cinémas du Monde.",
  "Chaque semaine tu découvres un projet en développement sur WeFilmGood. On te propose aussi un long métrage qui reprend des thématiques proches.",
  "Tu écoutes un StoryPitch de 2 minutes max, tu donnes ton avis sur l'histoire, tu échanges directement avec l'auteur, tu votes pour le film que tu aimerais voir réalisé. Première édition prévue mi-janvier.",
  "Pour garantir l’équité entre tous les films diffusés au fil du mois, les votes du public restent confidentiels jusqu’au bilan mensuel.",
];

/**
 * Les projets d'exemple du haut de l'accueil tant que le CinéCrush est fermé :
 * trois faux projets, aucun vrai membre (12/12 puis 14/12, Sarah : « C'est un
 * faux projet qui peut être mis sur la home page pour remplacer Coming soon.
 * Idem pour le projet Factice. Cela en fait 3 »).
 */
export const PROJETS_VITRINE = [
  "52e620b7-7629-4101-be6d-07ff68bffe71", // COMING SOON! (Nicolas)
  "25945b16-8c74-4b99-a40b-476bd40246fd", // CANEVAS (Nicolas, nicolas@swellfilms.fr depuis le 29/12)
  "51b28faa-8971-484c-aac9-a58461533a9f", // FACTICE (Sarah)
];

/** Un projet par jour, à tour de rôle : il change à minuit, heure de Paris, pas à chaque visite. */
export function projetVitrineDuJour(maintenant = new Date()): string {
  const jourAParis = maintenant.toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
  const numero = Math.floor(Date.parse(`${jourAParis}T00:00:00Z`) / 86_400_000);
  return PROJETS_VITRINE[numero % PROJETS_VITRINE.length];
}

/**
 * Le projet d'essai de la page CinéCrush tant qu'elle est fermée (26/12/2026,
 * Sarah : « afficher la page CinéCrush avec le projet "Coming Soon". Pour
 * l'instant juste pour moi en admin »). Faux projet, faux porteur. Il suit la
 * semaine en cours tout seul : voir `suivreLaSemaine` dans cinecrush/page.tsx.
 */
export const PROJET_ESSAI_CINECRUSH = PROJETS_VITRINE[0];

/**
 * Le premier mois du CinéCrush Slate (27/12/2026, Sarah). Les mois d'avant
 * ne se montrent qu'à l'administration : leurs semaines étaient des essais,
 * avec de vrais projets dont les auteurs ne savent rien. À corriger si le
 * lancement glisse.
 */
// Février (29/12/2026, Sarah : « Je commencerai en février ») : janvier est le mois des quatre faux projets.
export const PREMIER_MOIS_SLATE = "2027-02";

/**
 * L'image de StoryPitch d'un faux projet d'essai qui n'a pas de vidéo
 * (29/12/2026, Sarah : « Voici la photo pour le StoryPitch de Maxime Azerty »,
 * puis « Sur l'écran du StoryPitch ») : elle tient lieu de vidéo dans l'écran
 * de la page de vote, la semaine de ce projet. Les cartes du tableau gardent
 * l'illustration du projet. Le fichier est dans le stockage fermé
 * « project-media ». À retirer avec les faux projets, avant l'ouverture.
 */
export const IMAGES_STORYPITCH_ESSAI: Record<string, string> = {
  // STAY TUNED (Maxime Azerty)
  "626d77e3-6140-4664-975f-2c99717d576e": "cinecrush-essai/626d77e3-6140-4664-975f-2c99717d576e-storypitch.webp",
};
