"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * Sarah trie un type de lieu de Film France (02/01/2027) : accepté, il est
 * proposé aux auteurs dans « Décors & lieux » (orthographe corrigeable) ;
 * refusé, il reste de côté, récupérable. La page n'est pas rechargée : la
 * ligne reste en place, pour qu'elle ne saute pas sous ses yeux.
 */
export async function deciderDecor(
  id: number,
  decision: "accepte" | "refuse" | "a_voir",
  label?: string,
): Promise<{ ok: true } | { erreur: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("decider_decor_film_france", {
    p_id: id,
    p_decision: decision,
    p_label: label?.trim() || null,
  });
  if (error) {
    console.error("Décors Film France : échec", error.message);
    return { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  }
  return { ok: true };
}
