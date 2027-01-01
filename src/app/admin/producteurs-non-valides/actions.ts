"use server";

import { createClient } from "@/lib/supabase/server";

export type Choix = "producteur" | "auteur" | "talent" | "cinephile";
const CHOIX: Choix[] = ["producteur", "auteur", "talent", "cinephile"];

/**
 * Sarah tranche pour un inscrit de WFG 1 que la règle du 08/10 avait placé en
 * CinéFan (30/12/2026), avec les quatre choix de l'ancien onglet « CinéFans
 * avec un métier » (01/01/2027 : « Je pourrais le mettre "Auteur" plutôt mais
 * je ne peux pas », « Oui, réunis-les »). Producteur et talent : elle se
 * porte garante, le profil est validé du même geste. CinéFan : il reste où il
 * est et sort de la liste. La base fait le travail (0525).
 */
export async function trancherProfessionnel(profileId: string, choix: Choix): Promise<{ ok: true } | { erreur: string }> {
  const echec = { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return { erreur: "Réservé à l'administration." };
  if (!profileId || !CHOIX.includes(choix)) return echec;
  const { data, error } = await supabase.rpc("trancher_professionnel", { p_id: profileId, p_choix: choix });
  if (error || data !== true) {
    if (error) console.error("Professionnels non validés : échec", error.message);
    return echec;
  }
  return { ok: true };
}
