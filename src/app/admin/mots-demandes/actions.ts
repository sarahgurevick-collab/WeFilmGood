"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Un mot demandé par un auteur (05/12/2026, Sarah : « c'est moi qui valide en
 * admin ») : accepté, corrigé s'il le faut, il devient un mot-clé proposé à
 * tous ; refusé, il disparaît de la barre de l'auteur.
 */
export async function deciderMotDemande(formData: FormData) {
  const supabase = await createClient();
  const id = Number(formData.get("id"));
  if (!id) return;
  if (formData.get("refuser") === "1") {
    await supabase.rpc("refuser_mot_demande", { p_id: id });
  } else {
    await supabase.rpc("accepter_mot_demande", {
      p_id: id,
      p_label: String(formData.get("label") ?? "").trim() || null,
      p_theme: String(formData.get("theme") ?? "") || null,
    });
  }
  revalidatePath("/admin/mots-demandes");
}
