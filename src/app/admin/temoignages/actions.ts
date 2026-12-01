"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Les témoignages proposés par les membres (01/12/2026, Sarah : « en admin,
 * c'est moi qui les valide »). Valider publie le texte — tel que Sarah l'a
 * éventuellement corrigé — à la place de l'ancien témoignage du membre ;
 * refuser laisse l'ancien en ligne, s'il y en a un.
 */
async function service() {
  const supabase = await createClient();
  const { data: admin } = await supabase.rpc("is_admin");
  return admin === true ? createAdminClient() : null;
}

function rafraichir() {
  revalidatePath("/admin/temoignages");
  revalidatePath("/temoignages");
  revalidatePath("/");
}

export async function validerTemoignage(formData: FormData) {
  const a = await service();
  if (!a) return;
  const id = formData.get("profile_id") as string;
  const texte = ((formData.get("texte") as string) ?? "").trim().slice(0, 2000);
  if (!id || !texte) return;
  const maintenant = new Date().toISOString();
  const { error } = await a
    .from("profiles")
    .update({ testimonial: texte, testimonial_is_public: true, updated_at: maintenant })
    .eq("id", id);
  if (error) {
    console.error("validerTemoignage :", error.message);
    return;
  }
  await a.from("temoignages_proposes").update({ texte, statut: "valide", traite_le: maintenant }).eq("profile_id", id);
  rafraichir();
}

export async function refuserTemoignage(formData: FormData) {
  const a = await service();
  if (!a) return;
  const id = formData.get("profile_id") as string;
  if (!id) return;
  await a
    .from("temoignages_proposes")
    .update({ statut: "refuse", traite_le: new Date().toISOString() })
    .eq("profile_id", id)
    .eq("statut", "a_valider");
  rafraichir();
}
