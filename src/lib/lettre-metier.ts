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
  "Sound designer": "So",
  "Auteur de BD": "BD",
  Romancier: "Ro",
  "Auteur de Théâtre": "Th",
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
  if (tous.length <= max) return label;
  const gardes = new Set<string>();
  for (const m of [...PAR_IMPORTANCE.filter((p) => tous.includes(p)), ...tous]) {
    if (gardes.size >= max) break;
    gardes.add(m);
  }
  return `${tous.filter((m) => gardes.has(m)).join(" · ")} +`;
}
