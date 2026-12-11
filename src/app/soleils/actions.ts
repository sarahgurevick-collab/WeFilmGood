"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { avoirOuvert } from "@/lib/avoir-depot";

/**
 * « Prendre 1 soleil » depuis la page « Mes soleils » (11/12/2026, Sarah) :
 * 3,50 € de l'avoir du dépôt deviennent 1 soleil. La base vérifie tout
 * (adhésion payée, avoir valable, reste suffisant — 0400, 0401).
 */
export async function prendreSoleilAvecAvoir() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/soleils");
  const { data: estAdmin } = await supabase.rpc("is_admin");
  if (!avoirOuvert(estAdmin === true)) redirect("/soleils");
  const { data: pris } = await supabase.rpc("echanger_avoir_contre_soleils");
  revalidatePath("/soleils");
  redirect(`/soleils?avoir=${pris === true ? "soleils" : "non"}`);
}
