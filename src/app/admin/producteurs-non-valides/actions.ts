"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Sarah reclasse en producteur un inscrit de WFG 1 que la règle du 08/10
 * avait placé en CinéFan (30/12/2026). Elle se porte garante : le profil est
 * validé du même geste. Ne touche qu'un profil encore CinéFan.
 */
export async function passerProducteur(profileId: string): Promise<{ ok: true } | { erreur: string }> {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return { erreur: "Réservé à l'administration." };
  const admin = createAdminClient();
  if (!admin || !profileId) return { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  const { data, error } = await admin
    .from("profiles")
    .update({ category: "producteur", validation_status: "validee" })
    .eq("id", profileId)
    .eq("category", "cinephile")
    .select("id");
  if (error || !data || data.length === 0) {
    if (error) console.error("Producteurs non validés : échec", error.message);
    return { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  }
  await admin.from("profile_roles").upsert({ profile_id: profileId, role_slug: "producteur" }, { onConflict: "profile_id,role_slug", ignoreDuplicates: true });
  return { ok: true };
}
