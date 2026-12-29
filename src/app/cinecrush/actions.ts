"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cadreValide } from "@/lib/cinecrush-cadres";
import { filtrerCommentaire } from "@/lib/cinecrush-filtre";
import { estRecommande } from "@/lib/recommandations";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Un avis sous le CinéCrush de la semaine (24/10/2026, Sarah) : tout membre
 * connecté, gratuit, publié tout de suite — sauf si le filtre IA, quand il
 * est allumé, le met de côté pour l'administration. Une réponse se pose
 * sous un commentaire (parent_id) : l'auteur du projet, ou un membre.
 */
export async function commenterCineCrush(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/cinecrush/semaine");

  const cinecrushId = ((formData.get("cinecrush_id") as string) ?? "").trim();
  const parentId = ((formData.get("parent_id") as string) ?? "").trim() || null;
  const contenu = ((formData.get("contenu") as string) ?? "").trim().slice(0, 2000);
  if (!cinecrushId || !contenu) redirect("/cinecrush/semaine?erreur=vide#commentaires");

  // Le filtre : allumé par défaut, l'administration peut l'éteindre.
  const admin = createAdminClient();
  const { data: reglage } = admin
    ? await admin.from("cinecrush_reglages").select("valeur").eq("cle", "filtre_ia").maybeSingle<{ valeur: boolean }>()
    : { data: null };
  const filtre = reglage?.valeur ?? true;
  // Une personne recommandée par une personne sûre (25/12, Sarah : « c'est
  // moins de travail pour Mira ») : son avis paraît sans passer par le filtre.
  const verdict =
    filtre && !(await estRecommande(user.id)) ? await filtrerCommentaire(contenu) : { ok: true as const };

  const { error } = await supabase.from("cinecrush_commentaires").insert({
    cinecrush_id: cinecrushId,
    auteur_id: user.id,
    parent_id: parentId,
    contenu,
    statut: verdict.ok ? "publie" : "en_attente",
    motif_ia: verdict.ok ? null : verdict.motif,
  });
  if (error) redirect("/cinecrush/semaine?erreur=semaine#commentaires");

  revalidatePath("/cinecrush/semaine");
  revalidatePath("/admin/cinecrush");
  redirect(verdict.ok ? "/cinecrush/semaine#commentaires" : "/cinecrush/semaine?attente=1#commentaires");
}

/**
 * Le pouce sous un avis (07/12/2026, Sarah) : un toucher le pose, un second
 * le reprend. La base n'en garde qu'un par membre et par avis (0382).
 */
export async function basculerPouce(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/cinecrush/semaine");
  const id = ((formData.get("id") as string) ?? "").trim();
  if (id) {
    const { data: repris } = await supabase
      .from("cinecrush_pouces")
      .delete()
      .eq("commentaire_id", id)
      .eq("profile_id", user.id)
      .select("commentaire_id");
    if (!repris || repris.length === 0) {
      await supabase.from("cinecrush_pouces").insert({ commentaire_id: id, profile_id: user.id });
    }
  }
  revalidatePath("/cinecrush/semaine");
  redirect("/cinecrush/semaine#commentaires");
}

/**
 * La note du CinéFan (27/12/2026, Sarah : « Le vote devient une note sur 5 ») :
 * de 1 à 5 étoiles, donnée ou changée pendant la semaine du projet. Les règles
 * sont dans la base (0482, 0510) : une par membre, jamais sur son propre
 * projet, plus rien une fois la semaine finie.
 */
export async function noterCineCrush(cinecrushId: string, note: number): Promise<boolean> {
  if (!Number.isInteger(note) || note < 1 || note > 5) return false;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  // Pas de note sans avoir regardé le StoryPitch jusqu'au bout (29/12/2026,
  // Sarah : « normalement ce n'est pas possible si je n'ai pas vu le
  // storypitch en entier »). Un projet sans StoryPitch se note librement.
  if (!(await storypitchVuOuAbsent(cinecrushId, user.id))) return false;
  // D'abord changer la note déjà donnée ; sinon en poser une. (La base ne
  // laisse modifier que la colonne « note » : pas d'upsert ici.)
  const { data: changee, error: erreurChange } = await supabase
    .from("cinecrush_votes")
    .update({ note })
    .eq("cinecrush_id", cinecrushId)
    .eq("profile_id", user.id)
    .select("cinecrush_id");
  if (erreurChange) return false;
  if (changee && changee.length > 0) return true;
  const { error } = await supabase
    .from("cinecrush_votes")
    .insert({ cinecrush_id: cinecrushId, profile_id: user.id, note });
  return !error;
}

/** Le membre a-t-il vu le StoryPitch jusqu'au bout — ou le projet n'en a-t-il pas ? */
async function storypitchVuOuAbsent(cinecrushId: string, profileId: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  const { data: crush } = await admin.from("cinecrush").select("project_id").eq("id", cinecrushId).maybeSingle<{ project_id: string }>();
  if (!crush) return false;
  const { data: pitch } = await admin
    .from("project_videopitchs")
    .select("videopitch_fr, videopitch_en")
    .eq("project_id", crush.project_id)
    .maybeSingle<{ videopitch_fr: string | null; videopitch_en: string | null }>();
  if (!pitch?.videopitch_fr && !pitch?.videopitch_en) return true;
  const { data: vu } = await admin
    .from("cinecrush_storypitch_vus")
    .select("cinecrush_id")
    .eq("cinecrush_id", cinecrushId)
    .eq("profile_id", profileId)
    .maybeSingle();
  return !!vu;
}

/**
 * Le StoryPitch de la semaine a été regardé jusqu'au bout (27/12/2026, Sarah) :
 * avec la note, c'est ce qui débloque le film cadeau.
 */
export async function storypitchVu(cinecrushId: string): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { error } = await supabase
    .from("cinecrush_storypitch_vus")
    .upsert({ cinecrush_id: cinecrushId, profile_id: user.id }, { onConflict: "cinecrush_id,profile_id", ignoreDuplicates: true });
  return !error;
}

/** Retirer son propre commentaire. */
export async function retirerMonCommentaire(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/cinecrush/semaine");
  const id = ((formData.get("id") as string) ?? "").trim();
  if (id) {
    await supabase.from("cinecrush_commentaires").update({ statut: "retire" }).eq("id", id).eq("auteur_id", user.id);
  }
  revalidatePath("/cinecrush/semaine");
  redirect("/cinecrush/semaine#commentaires");
}

/**
 * Le cadre de la carte des Galaxies, choisi depuis la page CinéCrush
 * (26/12/2026, Sarah : « un sélecteur avec une collection de cadres que je
 * pourrais utiliser chaque semaine »). Administration seulement.
 */
export async function choisirCadre(formData: FormData) {
  const supabase = await createClient();
  const { data: estAdmin } = await supabase.rpc("is_admin");
  if (estAdmin !== true) redirect("/cinecrush/semaine");
  const id = ((formData.get("cinecrush_id") as string) ?? "").trim();
  const admin = createAdminClient();
  if (id && admin) await admin.from("cinecrush").update({ cadre: cadreValide(formData.get("cadre")) }).eq("id", id);
  revalidatePath("/cinecrush/semaine");
  revalidatePath("/galaxies");
  redirect("/cinecrush/semaine");
}
