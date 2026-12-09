"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { PAYS } from "@/lib/pays";

/**
 * Sarah pose la ville et le pays où habite un talent (09/12/2026), depuis
 * l'onglet « Profils sans pays ». Le pays est le code à deux lettres de la
 * liste du site. La page n'est pas rechargée : la ligne reste en place,
 * marquée comme enregistrée, pour qu'elle ne saute pas sous ses yeux.
 */
export async function poserVillePays(
  profileId: string,
  ville: string,
  pays: string,
): Promise<{ ok: true } | { erreur: string }> {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return { erreur: "Réservé à l'administration." };
  const admin = createAdminClient();
  const code = pays.trim().toUpperCase();
  if (!admin || !profileId || !PAYS.some((p) => p.code === code)) {
    return { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  }
  const { error } = await admin
    .from("profiles")
    .update({ country: code, ...(ville.trim() ? { city: ville.trim() } : {}) })
    .eq("id", profileId);
  if (error) {
    console.error("Profils sans pays : échec", error.message);
    return { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  }
  return { ok: true };
}
