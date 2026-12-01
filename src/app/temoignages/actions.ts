"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Le membre propose son témoignage (01/12/2026, Sarah). Il n'en a qu'un :
 * une nouvelle proposition remplace la précédente, et remplacera le
 * témoignage en ligne une fois validée par l'administration.
 */
export async function proposerTemoignage(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/temoignages");

  const texte = ((formData.get("texte") as string) ?? "").trim().slice(0, 2000);
  if (!texte) redirect("/temoignages");
  const { error } = await supabase.rpc("proposer_temoignage", { p_texte: texte });
  if (error) console.error("proposer_temoignage :", error.message);
  redirect(error ? "/temoignages" : "/temoignages?envoye=1");
}
