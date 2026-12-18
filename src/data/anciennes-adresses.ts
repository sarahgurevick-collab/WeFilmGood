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
  "/membership": "/adhesion",
  "/news": "/succes", // la page « Success stories » de WFG 1
  "/festivals-and-residences/:reste*": "/notre-histoire",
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

/**
 * Les fiches de l'ancien site réunies avec une autre (doublons d'un même
 * projet) : ancien numéro de la fiche supprimée → ancien numéro de la fiche
 * gardée (17/12/2026, Sarah : « Oui, fais-le »). Sans cela, leur lien mènerait
 * à l'accueil. À compléter à chaque nouvelle réunion de deux fiches.
 */
export const FICHES_REUNIES: Record<string, string> = {
  "511": "488", // M'ba
  "553": "221", // Hadji
  "706": "1758", // Balthus
  "820": "6261", // Le dernier Viking
  "924": "1379", // LEF
  "1171": "1295", // Effet Miroir
  "1244": "3266", // Vore
  "1296": "1297", // Zorcel
  "1336": "1422", // Saint-Jude
  "2088": "5331", // Mon HLM
  "2648": "2563", // Chevalier Blanc
  "4664": "5737", // Family Blood
  "4731": "6217", // Le roman de Demba
  "5166": "5422", // Micro-Organismes
  "5501": "6683", // Erlkönig
  "5782": "5884", // L'ombre des Hamptons
  "6194": "6198", // Factice
  "6420": "6406", // Three Knots
  "6551": "6263", // La Concession
  "6559": "6557", // Boss Daddy
  "6569": "6570", // L'Homme rouge
};
