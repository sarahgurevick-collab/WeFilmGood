"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { LANGUES_LECTURE } from "@/lib/langues";
import { createClient } from "@/lib/supabase/server";

/**
 * L'orange n'est pas un choix : la plateforme l'allume à l'acceptation
 * d'une lecture. Le lecteur ne pilote que sa disponibilité.
 */
const VOYANTS_CHOISIS = ["vert", "rouge"];

async function requireReader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/connexion?next=/lecteur");
  }

  const { data: readerRole } = await supabase
    .from("profile_roles")
    .select("role_slug")
    .eq("profile_id", user.id)
    .eq("role_slug", "lecteur")
    .maybeSingle();

  if (!readerRole) {
    redirect("/");
  }

  return { supabase, user };
}

export async function updateAvailability(formData: FormData) {
  const { supabase, user } = await requireReader();

  const status = formData.get("availability_status") as string;
  if (!VOYANTS_CHOISIS.includes(status)) {
    redirect("/lecteur");
  }

  // Une lecture acceptée verrouille le voyant : on ne se déclare pas
  // indisponible après avoir pris un texte en charge.
  const { data: enCours } = await supabase
    .from("reading_assignments")
    .select("id")
    .eq("reader_id", user.id)
    .eq("status", "en_cours")
    .maybeSingle();

  if (enCours) {
    redirect("/lecteur");
  }

  // Se déclarer indisponible ne touche que les prochains projets (16/11,
  // Sarah) : un projet déjà proposé reste proposé, le lecteur l'accepte ou le
  // refuse lui-même. Avant, décocher refusait aussitôt le projet proposé
  // (Jean Sebald, « Plus jamais walk »).

  await supabase
    .from("reader_profiles")
    .upsert({ profile_id: user.id, availability_status: status, updated_at: new Date().toISOString() });

  revalidatePath("/lecteur");
}

export async function respondToAssignment(formData: FormData) {
  const { supabase, user } = await requireReader();

  const assignmentId = formData.get("assignment_id") as string;
  const decision = formData.get("decision") as string;
  const accepte = decision === "accepte";

  // Refuser un projet déjà accepté (changement de planning, 16/11, Sarah) :
  // le voyant orange s'éteint, le lecteur redevient disponible.
  const { data: avant } = await supabase
    .from("reading_assignments")
    .select("status")
    .eq("id", assignmentId)
    .eq("reader_id", user.id)
    .maybeSingle<{ status: string }>();

  // Une page restée ouverte : une lecture déjà refusée ou rendue ne se rouvre pas.
  if (avant?.status !== "proposee" && avant?.status !== "en_cours") {
    revalidatePath("/lecteur");
    return;
  }
  if (accepte && avant.status === "en_cours") redirect(`/lecteur/${assignmentId}`);

  const { error } = await supabase
    .from("reading_assignments")
    .update({
      status: accepte ? "en_cours" : "refusee",
      responded_at: new Date().toISOString(),
    })
    .eq("id", assignmentId)
    .eq("reader_id", user.id);

  // Accepter un projet ne change plus le voyant (18/11, Sarah) : un lecteur
  // peut avoir plusieurs projets d'avance, le nombre dans le menu suffit.
  if (!accepte && avant?.status === "en_cours") {
    await supabase
      .from("reader_profiles")
      .upsert({ profile_id: user.id, availability_status: "vert", updated_at: new Date().toISOString() });
  }

  revalidatePath("/lecteur");
  // Accepter ouvre aussitôt le projet (12/12, Sarah).
  if (accepte && !error) redirect(`/lecteur/${assignmentId}`);
}

/** Les langues que le lecteur accepte de lire, cochées depuis son profil (16/10). */
export async function choisirLanguesLues(formData: FormData) {
  const { supabase, user } = await requireReader();

  const coches = formData
    .getAll("langue")
    .map(String)
    .filter((l) => LANGUES_LECTURE.includes(l));
  // Toujours la liste cochée, même complète : « rien d'enregistré » veut
  // dire français seulement, plus « toutes » (24/11, Sarah).
  const langues = coches;

  await supabase
    .from("reader_profiles")
    .upsert({ profile_id: user.id, langues, updated_at: new Date().toISOString() });

  revalidatePath("/admin/projets-en-attente");
  redirect("/lecteur/profil?enregistre=1");
}

/**
 * Les coordonnées du lecteur (04/11/2026, Sarah : « où les nouveaux lecteurs
 * mettent leur téléphone ? Je dois savoir où ils habitent, nom prénom »).
 * Nom, prénom, ville et pays vont sur le profil ; téléphone, adresse et code
 * postal dans les coordonnées privées, que seule l'équipe voit (les mêmes que
 * celles d'un membre, reprises sur la facture du lecteur).
 */
export async function enregistrerCoordonneesLecteur(formData: FormData) {
  const { supabase, user } = await requireReader();
  const champ = (nom: string) => String(formData.get(nom) ?? "").trim();
  const prenom = champ("first_name");
  const nom = champ("last_name");
  const phone = champ("phone");
  const address = champ("address");
  const postal = champ("postal_code");
  const city = champ("city");
  const country = champ("country").toUpperCase();

  // Le téléphone reste facultatif, comme pour les membres (04/11, Sarah).
  if (!prenom || !nom || !address || !postal || !city || !country) {
    redirect("/lecteur/profil?erreur=" + encodeURIComponent("Tous les champs de tes coordonnées sont obligatoires, sauf le téléphone.") + "#coordonnees");
  }

  const { error } = await supabase
    .from("profiles")
    .update({ first_name: prenom, last_name: nom, full_name: `${prenom} ${nom}`, city, country })
    .eq("id", user.id);
  const { error: erreurPrive } = await supabase
    .from("profile_private_details")
    .upsert({ profile_id: user.id, phone: phone || null, address, postal_code: postal, updated_at: new Date().toISOString() });
  if (error || erreurPrive) {
    console.error("Coordonnées du lecteur refusées :", error?.message ?? erreurPrive?.message);
    redirect("/lecteur/profil?erreur=" + encodeURIComponent("Tes coordonnées n'ont pas pu être enregistrées. Réessaie dans un instant.") + "#coordonnees");
  }

  revalidatePath("/lecteur");
  redirect("/lecteur/profil?coordonnees=1#coordonnees");
}
