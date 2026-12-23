/**
 * La lettre du métier, pour l'avatar sans photo : un rond rouge (19/10/2026,
 * Sarah). Une personne sans photo, ou pas encore inscrite, ne doit pas laisser
 * deviner un genre. P, R, S, C, M, D, Mo, Dé, So validées par Sarah ; les
 * autres (BD, Ro, Th, FX, An, Ag, Di, Tr) sont de moi, à valider.
 */
const LETTRES: Record<string, string> = {
  Producteur: "P",
  Réalisateur: "R",
  Scénariste: "S",
  Comédien: "C",
  Compositeur: "M",
  "Directeur photo": "D",
  Monteur: "Mo",
  "Chef décorateur": "Dé",
  "Chef déco": "Dé",
  "Sound designer": "So",
  "Auteur de BD": "BD",
  Romancier: "Ro",
  "Auteur de Théâtre": "Th",
  // Noms du 23/12/2026 (Sarah) ; les anciens restent pour ce qui est déjà écrit en base.
  "Auteur BD": "BD",
  "Romancier / Écrivain": "Ro",
  Dramaturge: "Th",
  Documentaire: "Do",
  "Podcast / Audio": "Po",
  "Jeux vidéo": "Jv",
  "Créateur SFX/IA": "FX",
  "Animateur 2D/3D": "An",
  Agent: "Ag",
  Diffuseur: "Di",
  "Talonneur truquiste": "Tr",
  Lecteur: "L",
};

export function lettreDuMetier(label: string | null | undefined): string {
  if (!label) return "";
  // L'auteur porte tous ses métiers (« Scénariste · Réalisateur », 08/12) :
  // la lettre est celle du premier.
  const premier = label.split(" · ")[0].trim();
  return LETTRES[premier] ?? premier.charAt(0).toUpperCase();
}

/**
 * Sous un visage, on écrit l'activité, pas la personne : « Réalisation » et
 * non « Réalisateur » (08/12/2026, Sarah : « J'avais un visage d'un talent
 * femme avec Réalisateur en dessous, je vais me faire assassiner »). Le site
 * ne sait pas si un talent est une femme ou un homme, et ne le devine pas.
 * Mots validés par Sarah le 08/12 ; un métier absent de cette liste garde
 * son nom tant qu'elle n'a pas choisi son mot.
 */
const ACTIVITES: Record<string, string> = {
  Scénariste: "Scénario",
  Réalisateur: "Réalisation",
  Producteur: "Production",
  Comédien: "Interprétation",
  Compositeur: "Musique",
  Monteur: "Montage",
  "Directeur photo": "Image",
  "Chef décorateur": "Décor",
  "Chef déco": "Décor",
  // Suite validée le 08/12 (« Oui, ces mots »). « Agent » reste « Agent ».
  "Auteur de BD": "Bande dessinée",
  Romancier: "Roman",
  "Auteur de Théâtre": "Théâtre",
  // Noms du 23/12/2026 : mêmes mots que les anciens ; les trois nouveaux gardent leur nom.
  "Auteur BD": "Bande dessinée",
  "Romancier / Écrivain": "Roman",
  Dramaturge: "Théâtre",
  "Sound designer": "Son",
  "Créateur SFX/IA": "Effets spéciaux / IA",
  "Animateur 2D/3D": "Animation 2D/3D",
  Distributeur: "Distribution",
  Diffuseur: "Diffusion",
  "Talonneur truquiste": "Étalonnage / Trucage",
  Lecteur: "Lecture",
};

/** Un métier, ou plusieurs séparés par « · » : chacun devient son activité. */
export function activites(label: string | null | undefined): string {
  if (!label) return "";
  return label
    .split(" · ")
    .map((m) => ACTIVITES[m.trim()] ?? m)
    .join(" · ");
}

/**
 * Les métiers de l'auteur sous son portrait (08/12/2026, Sarah : « afficher
 * les principaux métiers […] et peut-être un petit + qu'on verrait avec sa
 * bio ») : trois au plus, puis « + » s'il en a d'autres. La liste entière se
 * lit sur sa fiche ouverte, avec la bio.
 *
 * Quand il faut choisir, l'ordre d'importance est celui de Sarah (08/12) :
 * Scénariste, Réalisateur, Producteur, puis Comédien, Compositeur, puis les
 * autres dans l'ordre de la liste. Les trois retenus s'écrivent dans
 * l'ordre de la liste.
 */
const PAR_IMPORTANCE = ["Scénariste", "Réalisateur", "Producteur", "Comédien", "Compositeur"];

export function metiersCourts(label: string | null | undefined, max = 3): string {
  if (!label) return "";
  const tous = label.split(" · ");
  if (tous.length <= max) return activites(label);
  const gardes = new Set<string>();
  for (const m of [...PAR_IMPORTANCE.filter((p) => tous.includes(p)), ...tous]) {
    if (gardes.size >= max) break;
    gardes.add(m);
  }
  return `${activites(tous.filter((m) => gardes.has(m)).join(" · "))} +`;
}
