"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function admin() {
  const supabase = await createClient();
  const { data: estAdmin } = await supabase.rpc("is_admin");
  if (estAdmin !== true) redirect("/");
  return supabase;
}

/**
 * La page est rafraîchie sur place, sans la recharger (01/12, Sarah) : un
 * rechargement effaçait la fiche en cours de correction au-dessus du panneau
 * (texte, note) qui n'avait pas encore été enregistrée.
 */
const retourSur = (f: FormData) => {
  const r = String(f.get("retour") ?? "");
  // le chemin seul : la page se rafraîchit sur place, quels que soient ses réglages
  return r.startsWith("/") && !r.startsWith("//") ? r.split("?")[0] : "/admin/fiches";
};

/** Ajoute un film aux « Films à voir » d'un projet (déjà présent : rien ne change). */
export async function ajouterFilmAVoir(formData: FormData) {
  const supabase = await admin();
  const project_id = String(formData.get("project_id") ?? "");
  const film_id = Number(formData.get("film_id"));
  if (/^[0-9a-f-]{36}$/i.test(project_id) && Number.isInteger(film_id)) {
    const commentaire = String(formData.get("commentaire") ?? "").trim() || null;
    await supabase
      .from("projet_films_a_voir")
      .upsert({ project_id, film_id, commentaire }, { onConflict: "project_id,film_id", ignoreDuplicates: true });
    revalidatePath(`/projet/${project_id}/fiches`);
  }
  revalidatePath(retourSur(formData));
}

export async function retirerFilmAVoir(formData: FormData) {
  const supabase = await admin();
  await supabase.from("projet_films_a_voir").delete().eq("id", String(formData.get("id") ?? ""));
  revalidatePath("/projet", "layout");
  revalidatePath(retourSur(formData));
}

export async function commenterFilmAVoir(formData: FormData) {
  const supabase = await admin();
  await supabase
    .from("projet_films_a_voir")
    .update({ commentaire: String(formData.get("commentaire") ?? "").trim() || null })
    .eq("id", String(formData.get("id") ?? ""));
  revalidatePath("/projet", "layout");
  revalidatePath(retourSur(formData));
}

/** Un film repéré à tort dans une fiche (« la Révolution française ») : il quitte la liste des films cités (02/12). */
export async function retirerFilmCite(formData: FormData) {
  const supabase = await admin();
  const project_id = String(formData.get("project_id") ?? "");
  const tmdb = String(formData.get("tmdb_id") ?? "");
  const film_id = Number(formData.get("film_id"));
  if (/^[0-9a-f-]{36}$/i.test(project_id)) {
    if (/^\d+$/.test(tmdb)) {
      await supabase.from("films_cites").delete().eq("project_id", project_id).eq("tmdb_id", Number(tmdb));
    } else if (Number.isInteger(film_id)) {
      // une série, ou un film sans numéro TMDB (0359)
      await supabase.from("oeuvres_citees").delete().eq("project_id", project_id).eq("film_id", film_id);
    }
  }
  revalidatePath(retourSur(formData));
}

/** Un réalisateur repéré à tort (un personnage qui porte son nom). */
export async function retirerRealisateurCite(formData: FormData) {
  const supabase = await admin();
  const project_id = String(formData.get("project_id") ?? "");
  const realisateur = String(formData.get("realisateur") ?? "");
  if (/^[0-9a-f-]{36}$/i.test(project_id) && realisateur) {
    await supabase.from("realisateurs_cites").delete().eq("project_id", project_id).eq("realisateur", realisateur);
  }
  revalidatePath(retourSur(formData));
}
