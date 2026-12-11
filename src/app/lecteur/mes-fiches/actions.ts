"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Établit une facture à partir des fiches cochées.
 *
 * La base ne retient que les fiches du lecteur, validées et non encore
 * facturées : une fiche déjà réglée ne peut pas se glisser une seconde
 * fois dans une facture, même en forçant la requête.
 */
export async function etablirFacture(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/lecteur/mes-fiches");

  const choisies = formData.getAll("report_id").map(String).filter(Boolean);
  // Les anciennes fiches (WFG 1) que l'administration a débloquées.
  const anciennes = formData
    .getAll("ancienne_id")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  if (choisies.length === 0 && anciennes.length === 0) {
    redirect("/lecteur/mes-fiches?erreur=aucune");
  }

  const { data: facture } = await supabase.rpc("etablir_facture", {
    p_reports: choisies,
    p_anciennes: anciennes,
  });

  if (!facture) redirect("/lecteur/mes-fiches?erreur=impossible");

  // Le titre du document se choisit par le bouton cliqué (11/12) :
  // « Établir ma facture » ou « Établir ma note d'honoraires ».
  const type = formData.get("type");
  if (type === "facture" || type === "note_honoraires") {
    await supabase.rpc("choisir_type_facture", {
      p_facture: facture,
      p_type: type,
    });
  }
  redirect(`/lecteur/factures/${facture}`);
}
