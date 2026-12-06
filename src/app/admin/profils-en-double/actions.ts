"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Les deux décisions de la page « Profils en double » (06/12/2026) :
 * réunir deux profils (reunir_profils, 0376), ou dire que ce n'est pas la
 * même personne (le groupe ne revient plus, sauf nouveau profil au même nom).
 * Les deux fonctions vérifient elles-mêmes que c'est l'administration.
 */
export async function reunirProfils(garde: string, retires: string[]): Promise<{ ok: true } | { erreur: string }> {
  const supabase = await createClient();
  for (const retire of retires) {
    const { error } = await supabase.rpc("reunir_profils", { p_garde: garde, p_retire: retire });
    if (error) {
      console.error("Profils en double : échec", error.message);
      return { erreur: error.message || "La réunion a échoué. Réessaie dans un instant." };
    }
  }
  revalidatePath("/admin/profils-en-double");
  return { ok: true };
}

export async function ecarterDoublon(cle: string, ids: string[]): Promise<{ ok: true } | { erreur: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("ecarter_doublon", { p_cle: cle, p_ids: ids });
  if (error) {
    console.error("Profils en double : échec", error.message);
    return { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  }
  revalidatePath("/admin/profils-en-double");
  return { ok: true };
}
