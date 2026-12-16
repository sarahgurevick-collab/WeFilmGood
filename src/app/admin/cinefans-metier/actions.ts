"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type Choix = "cinephile" | "auteur" | "producteur" | "talent";
const CHOIX: Choix[] = ["cinephile", "auteur", "producteur", "talent"];

/**
 * Sarah tranche pour un CinéFan qui a un métier (16/12/2026 ; 0481). Une autre
 * catégorie passe par la même règle que l'écran des membres (producteur et
 * autre talent y entrent « à valider ») ; « CinéFan » le garde où il est et le
 * sort de la liste. La page n'est pas rechargée : la ligne reste sous ses
 * yeux, et elle peut changer d'avis.
 */
export async function trancherCinefan(profileId: string, choix: Choix): Promise<{ ok: true } | { erreur: string }> {
  const echec = { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return { erreur: "Réservé à l'administration." };
  const admin = createAdminClient();
  if (!admin || !profileId || !CHOIX.includes(choix)) return echec;

  const { error } = await supabase.rpc("admin_changer_categorie", { p_profile: profileId, p_category: choix });
  if (error) {
    console.error("CinéFans avec un métier : échec", error.message);
    return echec;
  }
  const { error: erreurNote } =
    choix === "cinephile"
      ? await admin.from("cinefans_confirmes").upsert({ profile_id: profileId }, { onConflict: "profile_id" })
      : await admin.from("cinefans_confirmes").delete().eq("profile_id", profileId);
  if (erreurNote) {
    console.error("CinéFans avec un métier : note impossible", erreurNote.message);
    return echec;
  }
  return { ok: true };
}
