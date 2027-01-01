"use server";

import { revalidatePath } from "next/cache";
import { chargerProjetAModifier } from "@/app/projet/blocs";
import { AUDIENCES, AVANCEMENTS, BUDGETS } from "@/app/projet/ChampsFiche";
import { POSTURES, TECHNIQUES } from "@/app/projet/formes";
import { IMAGES, deposerImage, recadrerEn16x9, retirerImages } from "@/app/projet/[id]/fichiers";

/**
 * La fiche remplie sur place, depuis « Mes projets » (04/12/2026, Sarah :
 * « les auteurs ne comprennent pas, c'est fouillis »). Chaque champ
 * s'enregistre seul, quand l'auteur en sort : plus de bouton
 * « Enregistrer ». Mêmes règles et mêmes messages que le formulaire du
 * bloc « La fiche » (projet/[id]/modifier/actions.ts), mais un champ à la
 * fois. Réservé à l'auteur et à l'administration (chargerProjetAModifier).
 */
export type Retour = { ok: boolean; message?: string };

const FORMATS = ["long_metrage", "court_metrage", "serie", "immersif_360_vr"];
// Pas de budget ni d'audience pour un court métrage (27/09) ni pour un format immersif (09/11).
const SANS_BUDGET_NI_AUDIENCE = ["court_metrage", "immersif_360_vr"];
const VALEURS_BUDGET = BUDGETS.map((b) => b.value);
const VALEURS_AUDIENCE = AUDIENCES.map((a) => a.value);
const VALEURS_POSTURE = POSTURES.map((p) => p.value);
const VALEURS_TECHNIQUE = TECHNIQUES.map((t) => t.value);

export type Champ =
  | "title"
  | "tagline"
  | "logline"
  | "synopsis"
  | "format"
  | "budget_range"
  | "progress_stage"
  | "target_audience"
  | "has_awards"
  | "awards_detail";

export async function enregistrerChamp(projectId: string, champ: Champ, valeur: string): Promise<Retour> {
  const { supabase, projet } = await chargerProjetAModifier(projectId, "fiche");
  const v = String(valeur ?? "").trim();
  const sansBudget = SANS_BUDGET_NI_AUDIENCE.includes(projet.format ?? "");
  let maj: Record<string, unknown>;

  switch (champ) {
    case "title":
      if (!v) return { ok: false, message: "Le titre est obligatoire." };
      maj = { title: v };
      break;
    case "tagline":
      if (!v) return { ok: false, message: "La tagline est obligatoire." };
      // Dès que l'auteur change la tagline proposée par WeFilmGood, elle est la sienne.
      maj = { tagline: v, ...(v !== (projet.tagline ?? "").trim() ? { tagline_proposee: false } : {}) };
      break;
    case "logline":
      maj = { logline: v || null };
      break;
    case "synopsis":
      maj = { synopsis: v || null };
      break;
    case "format":
      if (!FORMATS.includes(v)) return { ok: false, message: "Format de projet invalide." };
      maj = { format: v, ...(SANS_BUDGET_NI_AUDIENCE.includes(v) ? { budget_range: null, target_audience: null } : {}) };
      break;
    case "budget_range":
      if (v && !VALEURS_BUDGET.includes(v)) return { ok: false, message: "Budget estimé invalide." };
      maj = { budget_range: sansBudget ? null : v || null };
      break;
    case "progress_stage":
      if (v && !AVANCEMENTS.some((a) => a.value === v)) return { ok: false, message: "Avancement du projet invalide." };
      maj = { progress_stage: v || null };
      break;
    case "target_audience":
      if (v && !VALEURS_AUDIENCE.includes(v)) return { ok: false, message: "Audience ciblée invalide." };
      maj = { target_audience: sansBudget ? null : v || null };
      break;
    case "has_awards": {
      // Une sélection de la Maison des Scénaristes compte comme une
      // distinction : l'auteur ne peut pas fermer l'interrupteur.
      const { count } = await supabase
        .from("project_selections")
        .select("project_id", { count: "exact", head: true })
        .eq("project_id", projectId);
      const oui = v === "oui" || (count ?? 0) > 0;
      maj = { has_awards: oui, ...(oui ? {} : { awards_detail: null }) };
      break;
    }
    case "awards_detail":
      maj = { awards_detail: v || null };
      break;
    default:
      return { ok: false };
  }

  const { error } = await supabase
    .from("projects")
    .update({ ...maj, updated_at: new Date().toISOString() })
    .eq("id", projectId);
  if (error) return { ok: false, message: error.message };

  revalidatePath(`/projet/${projectId}`);
  return { ok: true };
}

/** Le genre du chapeau : la famille. Les sous-genres déjà posés sont gardés tant que la famille ne change pas. */
export async function enregistrerGenre(projectId: string, genre: string, sousGenres: string[]): Promise<Retour> {
  const { supabase } = await chargerProjetAModifier(projectId, "fiche");
  if (!genre) return { ok: false, message: "Le genre principal est obligatoire." };

  const { error } = await supabase
    .from("projects")
    .update({ genre_slug: genre, updated_at: new Date().toISOString() })
    .eq("id", projectId);
  if (error) return { ok: false, message: error.message };

  // La base ne garde que les sous-genres de la famille, trois au plus.
  await supabase.rpc("poser_sous_genres", { p_projet: projectId, p_slugs: (sousGenres ?? []).map(String).slice(0, 3) });

  revalidatePath(`/projet/${projectId}`);
  return { ok: true };
}

/**
 * Fiction ou documentaire (un seul) et la technique (plusieurs possibles),
 * choisis dans la roue des mots-clés (04/12). Ils restent dans leurs cases
 * de la fiche ; ils ne dépendent plus du genre.
 */
export async function enregistrerFormes(projectId: string, posture: string, techniques: string[]): Promise<Retour> {
  const { supabase } = await chargerProjetAModifier(projectId, "fiche");
  const { error } = await supabase
    .from("projects")
    .update({
      postures: VALEURS_POSTURE.includes(posture) ? [posture] : [],
      techniques: (techniques ?? []).map(String).filter((t) => VALEURS_TECHNIQUE.includes(t)),
      updated_at: new Date().toISOString(),
    })
    .eq("id", projectId);
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/projet/${projectId}`);
  return { ok: true };
}

/**
 * L'image de présentation, déposée d'un clic sur son emplacement. Comme au
 * bloc « Documents » : l'image complète est gardée, la vignette affichée
 * partout est une copie 16/9, ici centrée (le cadrage se règle toujours
 * depuis « Documents »). La nouvelle remplace l'ancienne.
 */
export async function enregistrerImage(formData: FormData): Promise<Retour> {
  const id = formData.get("project_id") as string;
  const image = formData.get("vignette") as File | null;
  const { supabase, projet } = await chargerProjetAModifier(id, "documents");

  if (!image || image.size === 0) return { ok: false };
  if (!IMAGES.includes(image.type)) {
    return { ok: false, message: "L'image de présentation doit être un JPG, un PNG, un WebP ou un AVIF." };
  }

  const { data: anciennes } = await supabase
    .from("project_files")
    .select("id, kind, storage_path")
    .eq("project_id", id)
    .in("kind", ["vignette", "vignette_origine"])
    .returns<{ id: string; kind: string; storage_path: string }[]>();

  const origine = await deposerImage(supabase, projet.owner_id, id, image, "vignette");
  if (!origine) {
    return { ok: false, message: "L'image de présentation n'a pas pu être enregistrée. Réessaie, ou écris-nous." };
  }
  const copie = await recadrerEn16x9(supabase, projet.owner_id, id, origine, 50, 50);
  if (!copie) {
    return { ok: false, message: "L'image de présentation n'a pas pu être recadrée. Réessaie, ou écris-nous." };
  }

  await supabase.from("project_files").insert([
    { project_id: id, storage_path: copie, kind: "vignette", original_name: image.name || "vignette" },
    { project_id: id, storage_path: origine, kind: "vignette_origine", original_name: image.name || null },
  ]);
  // Les anciennes lignes et leurs fichiers ne servent plus.
  if ((anciennes ?? []).length) {
    await supabase.from("project_files").delete().in("id", (anciennes ?? []).map((a) => a.id));
    await retirerImages(supabase, (anciennes ?? []).map((a) => a.storage_path).filter((c) => c !== origine && c !== copie));
  }

  revalidatePath(`/projet/${id}`);
  return { ok: true };
}

/**
 * Le cadrage, depuis le chapeau : l'auteur a fait glisser l'image dans son
 * cadre. La vignette est recadrée sur la partie choisie (x, y en %) à partir
 * de l'image complète — ou de la vignette actuelle, qui devient l'image
 * complète. Même règle que le bloc « Documents ».
 */
export async function recadrerImage(projectId: string, x: number, y: number): Promise<Retour> {
  const { supabase, projet } = await chargerProjetAModifier(projectId, "documents");
  const borne = (v: number) => (Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 50);

  const { data: anciennes } = await supabase
    .from("project_files")
    .select("id, kind, storage_path")
    .eq("project_id", projectId)
    .in("kind", ["vignette", "vignette_origine"])
    .order("uploaded_at", { ascending: true })
    .returns<{ id: string; kind: string; storage_path: string }[]>();
  const vignettes = (anciennes ?? []).filter((a) => a.kind === "vignette");
  const origine = (anciennes ?? []).filter((a) => a.kind === "vignette_origine").at(-1);
  const source = origine?.storage_path ?? vignettes.at(-1)?.storage_path ?? null;
  if (!source) return { ok: false };

  const copie = await recadrerEn16x9(supabase, projet.owner_id, projectId, source, borne(x), borne(y));
  if (!copie) {
    return { ok: false, message: "L'image de présentation n'a pas pu être recadrée. Réessaie, ou écris-nous." };
  }
  await supabase.from("project_files").insert([
    { project_id: projectId, storage_path: copie, kind: "vignette", original_name: "vignette" },
    ...(origine ? [] : [{ project_id: projectId, storage_path: source, kind: "vignette_origine", original_name: null }]),
  ]);
  // Les anciennes vignettes ne servent plus ; l'image complète est gardée.
  if (vignettes.length) {
    await supabase.from("project_files").delete().in("id", vignettes.map((a) => a.id));
    await retirerImages(supabase, vignettes.map((a) => a.storage_path).filter((c) => c !== source && c !== copie));
  }

  revalidatePath(`/projet/${projectId}`);
  return { ok: true };
}

/** Les mots-clés choisis par l'auteur, enregistrés au fil de la saisie ; le match est recalculé aussitôt. */
export async function enregistrerMotsCles(projectId: string, mots: string[], themes: string[]): Promise<Retour> {
  const { supabase } = await chargerProjetAModifier(projectId, "fiche");
  const { error } = await supabase.rpc("poser_mots_cles_auteur", {
    p_project: projectId,
    p_mots: (mots ?? []).map(String),
    p_themes: (themes ?? []).map(String),
  });
  if (error) return { ok: false, message: error.message };
  await supabase.rpc("calculer_match", { p_project: projectId });
  revalidatePath(`/projet/${projectId}`);
  return { ok: true };
}

/**
 * La rubrique « Décors & lieux » (01/01/2027) : ses mots et ses trois cases, enregistrés à
 * chaque changement. Ces mots ne comptent pas pour le match : il n'est pas recalculé.
 */
export async function enregistrerDecors(projectId: string, mots: string[], recherche: string[]): Promise<Retour> {
  const { supabase } = await chargerProjetAModifier(projectId, "fiche");
  const { error } = await supabase.rpc("poser_decors", {
    p_project: projectId,
    p_mots: (mots ?? []).map(String).slice(0, 200),
    p_recherche: (recherche ?? []).map(String).slice(0, 3),
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/projet/${projectId}`);
  return { ok: true };
}

/** Retire une photo du Moodboard, sans quitter la page. Jamais une autre sorte de fichier. */
export async function retirerPhotoMoodboard(projectId: string, fileId: string): Promise<Retour> {
  const { supabase } = await chargerProjetAModifier(projectId, "documents");
  const { data: fichier } = await supabase
    .from("project_files")
    .select("id, kind, storage_path")
    .eq("id", fileId)
    .eq("project_id", projectId)
    .maybeSingle<{ id: string; kind: string; storage_path: string }>();
  if (!fichier || fichier.kind !== "moodboard") return { ok: false };
  await supabase.from("project_files").delete().eq("id", fichier.id);
  await retirerImages(supabase, [fichier.storage_path]);
  revalidatePath(`/projet/${projectId}`);
  return { ok: true };
}
