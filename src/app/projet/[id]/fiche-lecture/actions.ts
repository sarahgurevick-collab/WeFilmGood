"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { noteSatisfaction } from "@/lib/satisfaction";
import { createClient } from "@/lib/supabase/server";

/**
 * La note choisie sur la roue, de 1 à 5 (champ « note », 14/12). Une page
 * restée ouverte avec l'ancien cercle envoie encore « stars », de 1 à 4.
 */
function noteEnvoyee(formData: FormData): number | null {
  const ancienne = Number(formData.get("stars"));
  const note = formData.has("note") ? Number(formData.get("note")) : ancienne > 1 ? ancienne + 1 : ancienne;
  return noteSatisfaction(note);
}

export async function rateReport(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const reportId = formData.get("report_id") as string;
  const projectId = formData.get("project_id") as string;
  const stars = noteEnvoyee(formData);

  if (!user) {
    redirect(`/connexion?next=/projet/${projectId}/fiche-lecture`);
  }
  if (!stars) {
    redirect(`/projet/${projectId}/fiche-lecture`);
  }

  // L'auteur peut revenir sur sa note : la dernière remplace la précédente
  // (14/12, Sarah, migration 0470).
  const { error } = await supabase.from("reading_report_ratings").upsert({
    reading_report_id: reportId,
    rated_by: user.id,
    stars,
    rated_at: new Date().toISOString(),
  });
  if (error) console.error("rateReport", error.message);

  revalidatePath(`/projet/${projectId}/fiche-lecture`);
  // Depuis le bandeau « Notez votre fiche de lecture » (04/11) : retour à la page d'où l'on vient.
  const retour = formData.get("retour");
  if (typeof retour === "string" && retour.startsWith("/") && !retour.startsWith("//")) {
    revalidatePath(retour);
    redirect(retour);
  }
}

/**
 * L'auteur note une ancienne fiche (WFG 1) jamais notée sur WFG 1, s'il le
 * souhaite, et peut changer la note donnée ici (14/12, migration 0470) ;
 * aucun rappel pour ces fiches (24/11, Sarah, migration 0328).
 */
export async function rateLegacyReport(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const projectId = formData.get("project_id") as string;
  const legacyId = Number(formData.get("legacy_review_id"));
  const stars = noteEnvoyee(formData);
  const retour = `/projet/${projectId}/fiches`;
  if (!user) redirect(`/connexion?next=${retour}`);
  if (Number.isInteger(legacyId) && stars) {
    await supabase.rpc("noter_ancienne_fiche", { p_legacy_review_id: legacyId, p_position: stars });
  }
  revalidatePath(retour);
  redirect(retour);
}
