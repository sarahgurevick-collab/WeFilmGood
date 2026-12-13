/**
 * Les adresses de l'ancien site (www.wefilmgood.com) et leur page sur le
 * nouveau (13/12/2026, Sarah : « ce qui est important c'est de ne pas perdre
 * les 10 années de liens »). À l'ouverture, l'ancien site renvoie chaque
 * adresse ici sans la changer (scripts/renvoi-ancien-site.htaccess) ; c'est
 * cette liste qui la mène au bon endroit. Renvois définitifs (301) : Google
 * transmet à la nouvelle page ce que l'ancienne avait gagné. Ne jamais les
 * retirer. Les fiches (/project-sheet/123) : src/app/project-sheet.
 */
const RENVOIS: Record<string, string> = {
  "/home": "/",
  "/homeCannes": "/",
  "/actions/:reste*": "/",
  "/call-for-entries/:reste*": "/appels-a-projets",
  "/faq": "/tutoriels",
  "/pricing": "/adhesion",
  "/video-library/:reste*": "/galaxies",
  "/projects-manager/:reste*": "/mes-projets",
  "/my-readings/:reste*": "/lecteur",
  "/settings/:reste*": "/profil",
  "/sign-in": "/connexion",
  "/sign_in": "/connexion",
  "/sign-up/:reste*": "/connexion",
  "/sign_up/:reste*": "/connexion",
  "/new-pwd/:reste*": "/connexion",
  "/special-register/:reste*": "/connexion",
  "/special_register/:reste*": "/connexion",
  "/screening-room/:reste*": "/connexion",
};

export const RENVOIS_ANCIEN_SITE = Object.entries(RENVOIS).map(([source, destination]) => ({
  source,
  destination,
  statusCode: 301 as const,
}));
