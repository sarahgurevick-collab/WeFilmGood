"use server";

import sharp from "sharp";
import { lecteurBandeAnnonce } from "@/lib/videopitch";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { echapper, envoyerEmail } from "@/lib/brevo";
import { createAdminClient, emailDuMembre } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sansProjet } from "@/lib/cinecrush-mois";
import { cadreValide } from "@/lib/cinecrush-cadres";
import { SITE } from "@/lib/adresse-du-site";

/** La programmation CinéCrush et la relecture des commentaires : l'administration seule. */
async function adminConnecte() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!user || !isAdmin) redirect("/");
  const admin = createAdminClient();
  if (!admin) redirect("/admin/cinecrush?erreur=" + encodeURIComponent("Indisponible."));
  return { user, admin, supabase };
}

const retour = (message?: string): never =>
  redirect(message ? `/admin/cinecrush?erreur=${encodeURIComponent(message)}` : "/admin/cinecrush");

function rafraichir() {
  revalidatePath("/admin/cinecrush");
  revalidatePath("/cinecrush");
  revalidatePath("/cinecrush/semaine");
  revalidatePath("/galaxies");
}

/** Un dimanche, au format AAAA-MM-JJ, sinon rien. */
function dimanche(valeur: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return null;
  const d = new Date(valeur + "T12:00:00Z");
  if (Number.isNaN(d.getTime()) || d.getUTCDay() !== 0) return null;
  return valeur;
}

/**
 * Programmer un projet sur une semaine. Le projet est choisi dans la
 * liste des candidats, ou par son titre exact (le projet doit avoir un
 * videopitch et une vignette). L'auteur est prévenu par email.
 */
export async function programmerCineCrush(formData: FormData) {
  const { user, admin } = await adminConnecte();
  const semaine = dimanche(((formData.get("semaine") as string) ?? "").trim());
  if (!semaine) retour("La date doit être un dimanche.");
  if (sansProjet(semaine!)) retour("C'est le cinquième dimanche du mois : il reste libre, quatre projets par mois.");

  let projectId = ((formData.get("project_id") as string) ?? "").trim();
  const titre = ((formData.get("titre") as string) ?? "").trim();
  if (!projectId && titre) {
    const { data: trouves } = await admin
      .from("projects")
      .select("id, title")
      .ilike("title", titre)
      .eq("is_public", true)
      .limit(2);
    if (!trouves || trouves.length === 0) return retour(`Aucun projet visible ne s'appelle « ${titre} ».`);
    if (trouves.length > 1) retour(`Deux projets s'appellent « ${titre} » : choisis-le dans la liste.`);
    projectId = trouves[0].id;
  }
  if (!projectId) retour("Choisis un projet.");

  const { data: projet } = await admin
    .from("projects")
    .select("id, title, owner_id, a_videopitch, owner:profiles!projects_owner_id_fkey(full_name)")
    .eq("id", projectId)
    .maybeSingle<{ id: string; title: string; owner_id: string; a_videopitch: boolean; owner: { full_name: string | null } | null }>();
  if (!projet) retour("Projet introuvable.");
  if (!projet!.a_videopitch) retour(`« ${projet!.title} » n'a pas de StoryPitch.`);

  const { error } = await admin
    .from("cinecrush")
    .insert({ project_id: projet!.id, semaine, cree_par: user.id, cadre: cadreValide(formData.get("cadre")) });
  if (error) {
    if (error.code === "23505") retour("Cette semaine est déjà prise, ou ce projet a déjà été CinéCrush.");
    retour(error.message);
  }

  // L'auteur est prévenu : c'est lui qui va faire venir du monde (Sarah, 24/10).
  const email = await emailDuMembre(projet!.owner_id);
  if (email) {
    const date = new Date(semaine! + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    await envoyerEmail({
      to: [{ email, name: projet!.owner?.full_name ?? undefined }],
      subject: `Ton projet « ${projet!.title} » sera le CinéCrush de la semaine du ${date}`,
      htmlContent: `<p>Bonjour,</p>
<p>Ton projet <strong>${echapper(projet!.title)}</strong> a été choisi comme <strong>CinéCrush</strong> de WeFilmGood pour la semaine du ${date} (du dimanche minuit au dimanche minuit).</p>
<p>Pendant cette semaine, ton StoryPitch est mis en avant sur la page CinéCrush et visible de tous les membres, qui peuvent laisser leurs avis en commentaires. Tu pourras leur répondre.</p>
<p>D'ici là, c'est une surprise pour les membres : rien n'est annoncé sur le site avant le dimanche. Mais toi, tu peux prévenir ton entourage : c'est toi qui feras venir du monde.</p>
<p><a href="${SITE}/cinecrush">${SITE}/cinecrush</a></p>
<p>L'équipe WeFilmGood</p>`,
    });
  }
  rafraichir();
  retour();
}

/** Changer le cadre de la carte des Galaxies pour une semaine programmée. */
export async function changerCadre(formData: FormData) {
  const { admin } = await adminConnecte();
  const id = (formData.get("id") as string) ?? "";
  if (id) await admin.from("cinecrush").update({ cadre: cadreValide(formData.get("cadre")) }).eq("id", id);
  rafraichir();
  retour();
}

/**
 * Le long métrage proposé avec le CinéCrush (26/12/2026, Sarah ; 0506) :
 * choisi sous un film de /admin/films-proches, retiré depuis la programmation.
 */
export async function choisirFilmCineCrush(formData: FormData) {
  const { admin } = await adminConnecte();
  const projectId = ((formData.get("project_id") as string) ?? "").trim();
  const filmId = Number(formData.get("film_id"));
  if (projectId && Number.isInteger(filmId) && filmId > 0) {
    await admin.from("cinecrush").update({ film_id: filmId }).eq("project_id", projectId);
  }
  rafraichir();
  retour();
}

export async function retirerFilmCineCrush(formData: FormData) {
  const { admin } = await adminConnecte();
  const id = (formData.get("id") as string) ?? "";
  if (id) await admin.from("cinecrush").update({ film_id: null }).eq("id", id);
  rafraichir();
  retour();
}

/**
 * La vidéo Vimeo du long métrage (26/12/2026, Sarah ; 0507). On colle
 * l'adresse de la page Vimeo ou du lecteur ; on n'en garde que le numéro,
 * et la clé d'une vidéo non répertoriée. Case vide : la vidéo est retirée.
 */
export async function poserVideoFilm(formData: FormData) {
  const { admin } = await adminConnecte();
  const filmId = Number(formData.get("film_id"));
  const colle = ((formData.get("vimeo") as string) ?? "").trim();
  if (Number.isInteger(filmId) && filmId > 0) {
    let video: string | null = null;
    if (colle) {
      const m = colle.match(/(?:^|vimeo\.com\/(?:[a-z]+\/)*)(\d{6,12})(?:(?:\/|\?h=)([0-9a-f]{6,20}))?/i);
      if (!m) return retour("Ce lien Vimeo n'est pas reconnu.");
      video = m[2] ? `${m[1]}?h=${m[2].toLowerCase()}` : m[1];
    }
    await admin.from("films_cnc").update({ video_vimeo: video }).eq("id", filmId);
  }
  rafraichir();
  retour();
}

/**
 * Autour du long métrage (27/12/2026, maquette de Sarah) : sa bande-annonce,
 * la bio et le portrait de qui l'a réalisé. Un champ vidé retire l'élément ;
 * le portrait ne change que si une image est choisie. Rien ne s'affiche sur
 * la page CinéCrush pour ce qui est vide.
 */
export async function poserAutourDuFilm(formData: FormData) {
  const { admin } = await adminConnecte();
  const filmId = Number(formData.get("film_id"));
  if (Number.isInteger(filmId) && filmId > 0) {
    const lien = ((formData.get("bande_annonce") as string) ?? "").trim();
    if (lien && !lecteurBandeAnnonce(lien)) return retour("Ce lien de bande-annonce n'est pas reconnu.");
    const bio = ((formData.get("bio") as string) ?? "").trim().slice(0, 3000);
    const maj: Record<string, string | null> = { bande_annonce: lien || null, realisateur_bio: bio || null };
    const image = formData.get("portrait");
    if (image instanceof File && image.size > 0) {
      if (image.size > 10 * 1024 * 1024) return retour("L'image du portrait est trop lourde (10 Mo au plus).");
      let jpeg: Buffer;
      try {
        jpeg = await sharp(Buffer.from(await image.arrayBuffer())).rotate().resize(240, 240, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
      } catch {
        return retour("Cette image n'a pas pu être lue.");
      }
      const chemin = `films/realisateur-${filmId}.jpg`;
      const { error } = await admin.storage.from("project-media").upload(chemin, jpeg, { contentType: "image/jpeg", upsert: true });
      if (error) return retour("Le portrait n'a pas pu être enregistré.");
      maj.realisateur_portrait = chemin;
    } else if (formData.get("retirer_portrait") === "on") {
      maj.realisateur_portrait = null;
    }
    await admin.from("films_cnc").update(maj).eq("id", filmId);
  }
  rafraichir();
  retour();
}

/** Retirer une semaine programmée (à venir, ou passée si besoin). */
export async function retirerCineCrush(formData: FormData) {
  const { admin } = await adminConnecte();
  const id = (formData.get("id") as string) ?? "";
  if (id) await admin.from("cinecrush").delete().eq("id", id);
  rafraichir();
  retour();
}

/** Un commentaire mis de côté par le filtre : publié ou retiré. Un commentaire publié : retiré. */
export async function modererCommentaire(formData: FormData) {
  const { admin } = await adminConnecte();
  const id = (formData.get("id") as string) ?? "";
  const geste = (formData.get("geste") as string) ?? "";
  if (id && (geste === "publier" || geste === "retirer")) {
    await admin
      .from("cinecrush_commentaires")
      .update({ statut: geste === "publier" ? "publie" : "retire" })
      .eq("id", id);
  }
  rafraichir();
  retour();
}

/** L'interrupteur du filtre IA. */
export async function reglerFiltreIa(formData: FormData) {
  const { admin } = await adminConnecte();
  const valeur = formData.get("valeur") === "oui";
  await admin.from("cinecrush_reglages").upsert({ cle: "filtre_ia", valeur });
  rafraichir();
  retour();
}
