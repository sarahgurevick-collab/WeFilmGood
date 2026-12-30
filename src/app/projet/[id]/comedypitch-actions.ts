"use server";

import { revalidatePath } from "next/cache";
import { estLeCinecrush } from "@/lib/comedypitch";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Envoyer une étoile filante à un ComedyPitch (13/11/2026 ; signe décidé
 * par Sarah et Nicolas le 12/11) : une seule par personne, jamais à soi-même,
 * et seulement si l'on a le droit de regarder ce ComedyPitch.
 */
export async function envoyerEtoileFilante(depotId: string): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const admin = createAdminClient();
  if (!user || !admin) return false;

  const { data: depot } = await admin
    .from("videopitch_depots")
    .select("id, project_id, deposant_id, genre")
    .eq("id", depotId)
    // Les MusicPitchs reçoivent les mêmes étoiles (23/11).
    .in("genre", ["comedypitch", "musicpitch"])
    .eq("etat", "valide")
    .maybeSingle<{ id: string; project_id: string; deposant_id: string; genre: string }>();
  if (!depot || depot.deposant_id === user.id) return false;

  // Mêmes droits que pour le regarder : la fiche ouverte (son projet, son
  // équipe, l'administration, un soleil dépensé), ou le CinéCrush de la semaine.
  const [{ data: estAdmin }, { data: ouverture }, { data: projet }, { data: equipier }, cinecrush, { data: ouvertATous }] = await Promise.all([
    supabase.rpc("is_admin"),
    supabase.from("gravity_ouvertures").select("project_id").eq("profile_id", user.id).eq("project_id", depot.project_id).maybeSingle(),
    admin.from("projects").select("owner_id").eq("id", depot.project_id).maybeSingle<{ owner_id: string }>(),
    admin.from("project_co_authors").select("profile_id").eq("project_id", depot.project_id).eq("profile_id", user.id).eq("status", "accepte").maybeSingle(),
    estLeCinecrush(admin, depot.project_id),
    // Les sélections ouvertes à tous les talents (27/12, 0512).
    supabase.rpc("projet_ouvert_a_tous", { p_project_id: depot.project_id }),
  ]);
  if (!(estAdmin === true || ouverture || projet?.owner_id === user.id || equipier || cinecrush || ouvertATous === true)) return false;
  // Fermés aux CinéFans (30/12, Sarah) : ni vus ni étoilés par le public qui vote.
  if (estAdmin !== true && projet?.owner_id !== user.id && !equipier) {
    const { data: moi } = await admin.from("profiles").select("category").eq("id", user.id).maybeSingle<{ category: string | null }>();
    if (moi?.category === "cinephile") return false;
  }
  // L'auteur et son équipe ne regardent un ComedyPitch qu'avec une adhésion
  // active (21/12, Sarah) ; le MusicPitch n'a pas changé.
  if (depot.genre === "comedypitch" && !(estAdmin === true || ouverture || cinecrush)) {
    const { data: adherent } = await supabase.rpc("a_une_adhesion_active", { p_profile_id: user.id });
    if (adherent !== true) return false;
  }

  const { error } = await admin
    .from("comedypitch_etoiles")
    .upsert({ depot_id: depotId, profile_id: user.id }, { onConflict: "depot_id,profile_id", ignoreDuplicates: true });
  if (error) return false;
  revalidatePath(`/projet/${depot.project_id}`);
  return true;
}
