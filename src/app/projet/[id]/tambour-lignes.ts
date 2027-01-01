/**
 * Les lignes du tambour de la fiche projet (06/12/2026, Sarah), dans
 * l'ordre. Une ligne sans contenu n'apparaît pas (Inspirations : « si
 * l'auteur n'en cite aucun, la ligne ne paraît pas »).
 */
export const LIGNES_TAMBOUR = ["Logline", "Avis WeFilmGood", "StoryPitch", "Personnages", "Mon équipe", "Moodboard", "Inspirations", "Décors & lieux", "Mes autres projets"] as const;
export type LigneTambour = (typeof LIGNES_TAMBOUR)[number];

export function lignesDuTambour(c: {
  logline: boolean;
  avis: boolean;
  storypitch: boolean;
  personnages: boolean;
  equipe: boolean;
  moodboard: boolean;
  inspirations: boolean;
  decors: boolean;
  autresProjets: boolean;
}): LigneTambour[] {
  const presente: Record<LigneTambour, boolean> = {
    Logline: c.logline,
    "Avis WeFilmGood": c.avis,
    StoryPitch: c.storypitch,
    Personnages: c.personnages,
    "Mon équipe": c.equipe,
    Moodboard: c.moodboard,
    Inspirations: c.inspirations,
    "Décors & lieux": c.decors,
    "Mes autres projets": c.autresProjets,
  };
  return LIGNES_TAMBOUR.filter((l) => presente[l]);
}
