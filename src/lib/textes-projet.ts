import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * La logline et le synopsis d'un projet (01/01/2027, migration 0532). Ces deux
 * colonnes ne se lisent plus en direct dans la table : la base ne les rend que
 * par cette fonction, une fiche à la fois, à l'auteur, à l'administration, au
 * lecteur attribué, ou au membre qui a ouvert la fiche (plafond d'ouvertures).
 * Ne jamais remettre « logline » ou « synopsis » dans un select de « projects ».
 */
export async function textesDuProjet(
  supabase: SupabaseClient,
  projectId: string,
): Promise<{ logline: string | null; synopsis: string | null }> {
  const { data } = await supabase.rpc("textes_du_projet", { p_project: projectId });
  const ligne = ((data ?? []) as { logline: string | null; synopsis: string | null }[])[0];
  return { logline: ligne?.logline ?? null, synopsis: ligne?.synopsis ?? null };
}
