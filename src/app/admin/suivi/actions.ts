"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Ce que Sarah note sur une adresse refusée par Brevo : une note libre et la
 * case « retrouvé » (administration seule, la table refuse les autres).
 */
export async function noterAdresseRefusee(profileId: string, note: string, retrouve: boolean) {
  const supabase = await createClient();
  const { data: estAdmin } = await supabase.rpc("is_admin");
  if (estAdmin !== true) return;

  const { data: avant } = await supabase
    .from("suivi_adresses_refusees")
    .select("retrouve_le")
    .eq("profile_id", profileId)
    .maybeSingle<{ retrouve_le: string | null }>();

  await supabase.from("suivi_adresses_refusees").upsert({
    profile_id: profileId,
    note: note.trim().slice(0, 500) || null,
    // La date du jour où la case a été cochée est gardée tant qu'elle le reste.
    retrouve_le: retrouve ? (avant?.retrouve_le ?? new Date().toISOString()) : null,
    updated_at: new Date().toISOString(),
  });
  revalidatePath("/admin/suivi");
}
