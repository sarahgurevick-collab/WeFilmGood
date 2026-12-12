"use server";

import { ficheSemblable } from "./titres";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { echapper, envoyerEmail } from "@/lib/brevo";
import { AUDIENCES, BUDGETS } from "./ChampsFiche";
import { POSTURES, TECHNIQUES } from "./formes";
import { IMAGES, deposerImage } from "./[id]/fichiers";

// Un documentaire ou un film d'animation n'est pas un format : selon sa
// durée, c'est un long ou un court métrage.
const FORMATS = ["long_metrage", "court_metrage", "serie", "immersif_360_vr"];
// Formats sans budget ni audience : le court métrage (27/09) et le format immersif 360/VR (09/11, Sarah).
const SANS_BUDGET_NI_AUDIENCE = ["court_metrage", "immersif_360_vr"];
const VALEURS_BUDGET = BUDGETS.map((b) => b.value);
const VALEURS_AUDIENCE = AUDIENCES.map((a) => a.value);
const VALEURS_POSTURE = POSTURES.map((p) => p.value);
const VALEURS_TECHNIQUE = TECHNIQUES.map((t) => t.value);

/**
 * Bloc 1 — crée la fiche. Une fois le projet créé, on enchaîne sur le
 * bloc 2, les documents : image, Moodboard et scénario se déposent là.
 */
export async function createProject(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/connexion?next=/projet");
  }

  const echec: (message: string) => never = (message) =>
    redirect("/projet?erreur=" + encodeURIComponent(message));

  // La création depuis la page blanche (04/12) : le chapeau seul, puis
  // « Mes projets », où le reste se remplit sur place.
  const enLigne = formData.get("retour") === "mes-projets";
  const arrivee = (id: string) => (enLigne ? `/mes-projets?projet=${id}` : `/projet/${id}/documents?cree=1`);

  const title = (formData.get("title") as string)?.trim();
  const tagline = (formData.get("tagline") as string)?.trim();
  const logline = (formData.get("logline") as string)?.trim();
  const synopsis = (formData.get("synopsis") as string)?.trim();
  const format = formData.get("format") as string;
  const genreSlug = (formData.get("genre_slug") as string)?.trim();
  // Marches 3 et 4 du genre (04/11) : au moins une case chacune.
  const postures = formData.getAll("postures").map(String).filter((v) => VALEURS_POSTURE.includes(v)).slice(0, 1);
  const techniques = formData.getAll("techniques").map(String).filter((v) => VALEURS_TECHNIQUE.includes(v));
  const budgetRange = formData.get("budget_range") as string;
  const targetAudience = formData.get("target_audience") as string;
  const hasAwards = formData.get("has_awards") === "oui";
  const awardsDetail = hasAwards ? (formData.get("awards_detail") as string)?.trim() || null : null;

  if (!title) echec("Le titre est obligatoire.");

  // Garde-fou (10/10, Sarah) : une seconde fiche pour le même projet est
  // l'erreur la plus fréquente de WFG 1. La case « C'est bien un autre
  // projet » est retirée (02/12, Sarah : huit « Boss Daddy » créés en une
  // minute, case cochée). Même titre qu'une de ses fiches dans le même
  // format : on refuse. Dans un autre format, c'est une adaptation : on
  // laisse passer. Et si la fiche vient d'être créée (retour en arrière puis
  // nouvel envoi), on ramène à elle sans message.
  {
    const { data: miennes } = await supabase
      .from("projects")
      .select("id, title, format, created_at")
      .eq("owner_id", user.id);
    const semblable = ficheSemblable(title, (miennes ?? []).filter((m) => m.format === format));
    if (semblable) {
      if (Date.now() - Date.parse(semblable.created_at) < 10 * 60 * 1000) {
        redirect(arrivee(semblable.id));
      }
      echec(`Tu as déjà une fiche « ${semblable.title} ».`);
    }
  }
  if (!tagline) echec("La tagline est obligatoire.");
  if (!format) echec("Le format est obligatoire.");
  if (!genreSlug) echec("Le genre principal est obligatoire.");
  // Fiction ou documentaire et la technique : la roue des mots-clés de
  // « Mes projets » les demande, pas la page blanche de création.
  if (!enLigne && postures.length === 0) echec("Indique s'il s'agit d'une fiction ou d'un documentaire.");
  if (!enLigne && techniques.length === 0) echec("Indique la technique : prise de vues réelles, animation, contenu IA, contenus hybrides ou formats immersifs.");
  if (!FORMATS.includes(format)) echec("Format de projet invalide.");
  if (budgetRange && !VALEURS_BUDGET.includes(budgetRange)) echec("Budget estimé invalide.");
  if (targetAudience && !VALEURS_AUDIENCE.includes(targetAudience)) echec("Audience ciblée invalide.");

  // L'image de présentation peut être choisie dès la création (facultative).
  const vignette = formData.get("vignette") as File | null;
  const aVignette = !!vignette && vignette.size > 0;
  if (aVignette && !IMAGES.includes(vignette.type)) {
    echec("L'image de présentation doit être un JPG, un PNG, un WebP ou un AVIF.");
  }

  const { data: project, error } = await supabase
    .from("projects")
    .insert({
      owner_id: user.id,
      title,
      tagline: tagline || null,
      tagline_proposee: false,
      logline: logline || null,
      synopsis: synopsis || null,
      format: format || null,
      genre_slug: genreSlug || null,
      postures,
      techniques,
      // Pas de budget ni d'audience pour un court métrage (27/09) ni pour un format immersif (09/11).
      budget_range: SANS_BUDGET_NI_AUDIENCE.includes(format) ? null : budgetRange || null,
      target_audience: SANS_BUDGET_NI_AUDIENCE.includes(format) ? null : targetAudience || null,
      has_awards: hasAwards,
      awards_detail: awardsDetail,
      status: "depose",
      // Un projet est visible des membres dès qu'il est créé (Sarah, 24/11, migration 0329).
      is_public: true,
    })
    .select("id")
    .single();

  if (error || !project) {
    echec(error?.message ?? "Une erreur est survenue, réessaie.");
  }

  // Les sous-genres (04/11) : la base ne garde que ceux de la famille, trois au plus.
  const sousGenres = formData.getAll("sous_genres").map(String).slice(0, 3);
  await supabase.rpc("poser_sous_genres", { p_projet: project.id, p_slugs: sousGenres });
  // Les mots-clés choisis par l'auteur (07/11) : trois nuages et des mots libres, dix au plus chacun.
  const motsAuteur = formData.getAll("mots_cles_auteur").map(String);
  if (motsAuteur.length) {
    const { error: sansMots } = await supabase.rpc("poser_mots_cles_auteur", {
      p_project: project.id,
      p_mots: motsAuteur,
      p_themes: formData.getAll("mots_cles_auteur_theme").map(String),
    });
    if (sansMots) console.error("Mots-clés de l'auteur non enregistrés :", sansMots.message);
    // Le match du projet (23/11) : recalculé dès que ses mots-clés changent (la fiche du match, elle, n'est offerte qu'une fois par mois : 0446).
    await supabase.rpc("calculer_match", { p_project: project.id });
  }

  if (aVignette) {
    const chemin = await deposerImage(supabase, user.id, project.id, vignette, "vignette");
    // La fiche existe déjà : un échec de l'image ne l'annule pas, l'auteur
    // pourra la redéposer dans le bloc « Documents », où il arrive ensuite.
    if (chemin) {
      await supabase.from("project_files").insert({
        project_id: project.id,
        storage_path: chemin,
        kind: "vignette",
        original_name: vignette.name,
      });
    }
  }

  if (user.email) {
    await envoyerEmail({
      to: [{ email: user.email }],
      subject: `Ta fiche projet « ${title} » est créée`,
      htmlContent: `
        <p>Bonjour,</p>
        <p>Ta fiche projet <strong>${echapper(title)}</strong> est créée sur WeFilmGood. Tu peux la compléter ou la modifier à tout moment depuis la page de ton projet : ses documents, ses personnages.</p>
      `,
    });
  }

  redirect(arrivee(project.id));
}
