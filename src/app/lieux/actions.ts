"use server";

import { estUneVilleDeLaListe } from "@/lib/villes";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { IMAGES, retirerImages } from "@/app/projet/[id]/fichiers";
import { alleger } from "@/lib/image";
import { createClient } from "@/lib/supabase/server";

/**
 * Les lieux de tournage (01/01/2027, Sarah) : « chacun dépose » son lieu, le
 * propose à un projet, et l'auteur valide. La base fait respecter qui fait
 * quoi (migration 0530).
 */
const texte = (f: FormData, cle: string, max: number) => String(f.get(cle) ?? "").trim().slice(0, max);
const retour = (projet: string, suite: string) => `/lieux?${projet ? `projet=${projet}&` : ""}${suite}`;

export async function deposerLieu(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/lieux");
  const projet = texte(formData, "projet", 40);
  const nom = texte(formData, "nom", 120);
  const ville = texte(formData, "ville", 120);
  const description = texte(formData, "description", 600);
  let site = texte(formData, "site_web", 300);
  if (site && !/^https?:\/\//i.test(site)) site = `https://${site}`;
  if (nom.length < 2 || ville.length < 2) redirect(retour(projet, "erreur=champs"));
  // La ville vient de la liste du site : c'est elle qui place l'épingle sur le globe (02/01/2027).
  if (!estUneVilleDeLaListe(ville)) redirect(retour(projet, "erreur=ville"));

  const fichier = formData.get("photo");
  let photo: string | null = null;
  if (fichier instanceof File && fichier.size > 0) {
    if (!IMAGES.includes(fichier.type)) redirect(retour(projet, "erreur=photo"));
    const image = await alleger(fichier);
    const chemin = `${user.id}/lieu-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const { error } = await supabase.storage.from("project-media").upload(chemin, image.donnees, { contentType: image.type });
    if (error) redirect(retour(projet, "erreur=photo"));
    photo = chemin;
  }

  // Partenaire privé ou Région : l'administration seule dépose à leur nom.
  const { data: admin } = await supabase.rpc("is_admin");
  const origine = admin === true ? texte(formData, "origine", 20) : "membre";
  const { error } = await supabase.from("lieux").insert({
    owner_id: user.id,
    nom,
    ville,
    description: description || null,
    site_web: site || null,
    photo_path: photo,
    origine: ["partenaire", "region"].includes(origine) ? origine : "membre",
    propose_par: admin === true ? texte(formData, "propose_par", 120) || null : null,
  });
  if (error) {
    console.error("Dépôt d'un lieu refusé :", error.message);
    if (photo) await retirerImages(supabase, [photo]);
    redirect(retour(projet, "erreur=depot"));
  }
  revalidatePath("/lieux");
  redirect(retour(projet, "depose=1"));
}

export async function retirerLieu(formData: FormData) {
  const supabase = await createClient();
  const id = texte(formData, "lieu", 40);
  const { data: lieu } = await supabase.from("lieux").select("photo_path").eq("id", id).maybeSingle<{ photo_path: string | null }>();
  const { error, count } = await supabase.from("lieux").delete({ count: "exact" }).eq("id", id);
  if (!error && count && lieu?.photo_path) await retirerImages(supabase, [lieu.photo_path]);
  revalidatePath("/lieux");
  redirect("/lieux");
}

/**
 * Proposer un lieu à un projet. Le déposant propose : l'auteur décidera.
 * L'auteur qui pioche dans la galerie pour son propre projet : validé d'office.
 */
export async function proposerLieu(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/lieux");
  const lieu = texte(formData, "lieu", 40);
  const projet = texte(formData, "projet", 40);
  // Il faut pouvoir lire le projet pour lui proposer un lieu.
  const { data: p } = await supabase.from("projects").select("id, owner_id").eq("id", projet).maybeSingle<{ id: string; owner_id: string }>();
  if (!p) redirect("/lieux");
  if (p.owner_id === user.id) {
    await supabase
      .from("lieu_propositions")
      .upsert({ lieu_id: lieu, project_id: projet, statut: "valide", decide_le: new Date().toISOString() }, { onConflict: "lieu_id,project_id" });
  } else {
    // Déjà proposé : on ne touche à rien (l'auteur a peut-être déjà décidé).
    await supabase.from("lieu_propositions").upsert({ lieu_id: lieu, project_id: projet }, { onConflict: "lieu_id,project_id", ignoreDuplicates: true });
  }
  revalidatePath(`/projet/${projet}`);
  revalidatePath("/mes-projets");
  redirect(retour(projet, "propose=1"));
}

/** L'auteur décide : « Valider sur ma carte » ou « Passer ». */
export async function deciderProposition(id: string, statut: "valide" | "refuse"): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lieu_propositions")
    .update({ statut: statut === "valide" ? "valide" : "refuse", decide_le: new Date().toISOString() })
    .eq("id", id)
    .select("project_id")
    .maybeSingle<{ project_id: string }>();
  if (error || !data) return { ok: false };
  revalidatePath(`/projet/${data.project_id}`);
  return { ok: true };
}
