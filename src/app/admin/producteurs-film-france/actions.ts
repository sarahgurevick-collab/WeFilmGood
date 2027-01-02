"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * Sarah note qu'un producteur de l'annuaire Film France a été invité
 * (02/01/2027), ou retire la note. La page n'est pas rechargée : la ligne
 * reste en place.
 */
export async function noterInvite(id: string, invite: boolean): Promise<{ ok: true } | { erreur: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("noter_producteur_invite", { p_id: id, p_invite: invite });
  if (error) {
    console.error("Producteurs Film France : échec", error.message);
    return { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  }
  return { ok: true };
}
