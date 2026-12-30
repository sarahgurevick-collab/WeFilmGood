"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * Sarah reclasse un inscrit de WFG 1 que la règle du 08/10 avait placé en
 * CinéFan (30/12/2026) : en producteur, ou en talent selon son métier de
 * WFG 1 (réalisateur, comédien, compositeur…). Elle se porte garante : le
 * profil est validé du même geste. La base fait le travail (0519) et ne
 * touche qu'un profil encore CinéFan.
 */
export async function passerProducteur(profileId: string): Promise<{ ok: true } | { erreur: string }> {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return { erreur: "Réservé à l'administration." };
  const { data, error } = await supabase.rpc("passer_professionnel", { p_id: profileId });
  if (error || data !== true) {
    if (error) console.error("Professionnels non validés : échec", error.message);
    return { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  }
  return { ok: true };
}
