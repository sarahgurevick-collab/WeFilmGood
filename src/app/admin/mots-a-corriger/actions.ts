"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Un mot de WFG 1 mal écrit : corrigé (ou gardé tel quel), il entre dans
 * la ligne « Mots-clés » des auteurs qui l'avaient choisi (05/12/2026).
 */
export async function corrigerMot(formData: FormData) {
  const supabase = await createClient();
  const id = Number(formData.get("keyword_id"));
  if (!id) return;
  const garder = formData.get("garder") === "1";
  const label = garder ? null : String(formData.get("correction") ?? "").trim() || null;
  await supabase.rpc("corriger_mot_wfg1", { p_keyword: id, p_label: label });
  revalidatePath("/admin/mots-a-corriger");
}
