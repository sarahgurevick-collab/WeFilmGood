import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Qui lit les fiches et voit les titres (12/11/2026, décision de Sarah).
 *
 * Sans adhésion, on ne voit des projets que leur carte : image, titre,
 * tagline, mots-clés — pas la fiche. Le titre était caché du 12/11 au
 * 07/12/2026 (« avec le titre et le résumé on retrouve l'auteur
 * ailleurs ») ; Sarah l'a rouvert le 07/12 : les taglines des fiches de
 * WFG 1 ne sont pas de l'auteur, donc introuvables ailleurs. Exceptions à
 * la fiche fermée : ses propres projets, ceux de son équipe, ceux que l'on
 * a ouverts avec un soleil ; l'administration et les adhérents lisent tout.
 */
export type AccesFiches = {
  /** Adhérent ou administration : toutes les fiches, tous les titres. */
  complet: boolean;
  /** Le titre de ce projet peut-il partir vers le navigateur ? */
  voitLeTitre: (projetId: string) => boolean;
};

export async function accesAuxFiches(supabase: SupabaseClient, userId: string | null | undefined): Promise<AccesFiches> {
  if (!userId) return { complet: false, voitLeTitre: () => false };
  const [{ data: admin }, { data: adherent }] = await Promise.all([
    supabase.rpc("is_admin"),
    supabase.rpc("a_une_adhesion_active", { p_profile_id: userId }),
  ]);
  // Depuis le 07/12/2026 (Sarah : « pour lancer WFG il vaut mieux laisser le
  // titre et la tagline », risque jugé très faible, à tester) : tout membre
  // connecté voit les titres. La fiche, elle, reste fermée sans adhésion.
  return { complet: admin === true || adherent === true, voitLeTitre: () => true };
}

/** L'âge et le sexe d'un personnage, en clair (« Femme · Adulte »). */
const LISIBLE: Record<string, string> = {
  homme: "Homme",
  femme: "Femme",
  autre: "Autre",
  enfant: "Enfant",
  adolescent: "Adolescent",
  adulte: "Adulte",
  senior: "Senior",
};
export function sexeEtAge(gender: string | null | undefined, ageRange: string | null | undefined): string {
  return [LISIBLE[gender ?? ""], LISIBLE[ageRange ?? ""]].filter(Boolean).join(" · ");
}
