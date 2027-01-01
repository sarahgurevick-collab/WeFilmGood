import type { SupabaseClient } from "@supabase/supabase-js";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { textesDuProjet } from "@/lib/textes-projet";

/**
 * La fiche projet se remplit en trois blocs, comme le profil : la fiche
 * elle-même, ses documents, ses personnages. Le premier crée le
 * projet ; les deux autres s'ouvrent ensuite, quand l'auteur veut.
 */
export type Bloc = "fiche" | "documents" | "personnages";

export const BLOCS: { cle: Bloc; numero: number; titre: string; resume: string; duree: string }[] = [
  {
    cle: "fiche",
    numero: 1,
    titre: "La fiche",
    resume:
      "Le titre · la tagline · la logline · le format, le genre, le budget et l'audience · les prix reçus.",
    duree: "5 minutes · c'est elle qui crée le projet",
  },
  {
    cle: "documents",
    numero: 2,
    titre: "Documents",
    resume:
      "L'image de présentation, celle qui représente ton projet dans les Galaxies · le Moodboard, visible sur la fiche seulement · le scénario en PDF.",
    duree: "3 minutes",
  },
  {
    cle: "personnages",
    numero: 3,
    titre: "Les personnages",
    resume: "Tes personnages, principaux et secondaires : un nom, un portrait, quelques lignes.",
    duree: "5 minutes",
  },
];

export function hrefBloc(projectId: string, cle: Bloc) {
  return cle === "fiche" ? `/projet/${projectId}/modifier` : `/projet/${projectId}/${cle}`;
}

export type Fait = Record<Bloc, boolean>;
export type Pourcent = Record<Bloc, number>;

const arrondi = (n: number, total: number) => (total === 0 ? 0 : Math.round((n / total) * 100));

/**
 * Où en est chaque bloc de la fiche : le badge ✓ du menu (`fait`, un
 * minimum atteint) et le pourcentage affiché à côté de son titre
 * (`pourcent`, qui monte jusqu'à 100 % seulement quand tout y est —
 * une fiche mieux remplie est mieux mise en avant par le site).
 *
 *  - la fiche : tagline, logline, format, genre, budget, audience ;
 *  - les documents : l'image de présentation, le Moodboard, le scénario ;
 *  - les personnages : jusqu'à trois, au-delà desquels le pourcentage
 *    plafonne — un producteur n'a pas besoin d'une liste plus longue
 *    pour se faire une idée du casting.
 */
export async function etatDesBlocs(
  supabase: SupabaseClient,
  projectId: string,
): Promise<{ fait: Fait; pourcent: Pourcent }> {
  const [{ data: projet }, { data: fichiers }, { count: personnages }] = await Promise.all([
    supabase
      .from("projects")
      .select("tagline, format, genre_slug, budget_range, target_audience")
      .eq("id", projectId)
      .maybeSingle(),
    supabase.from("project_files").select("kind").eq("project_id", projectId),
    supabase
      .from("characters")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId),
  ]);

  // La logline ne se lit plus en direct dans la table (0532).
  const textes = await textesDuProjet(supabase, projectId);
  const genresFichiers = (fichiers ?? []).map((f) => f.kind as string);
  const aVignette = genresFichiers.includes("vignette");
  const aScenario = genresFichiers.includes("scenario");
  const aMoodboard = genresFichiers.includes("moodboard");
  const nombrePersonnages = personnages ?? 0;

  // Pas de budget ni d'audience pour un court métrage (27/09) ni pour un
  // format immersif 360/VR (09/11) : ils ne comptent pas dans son remplissage.
  const court = projet?.format === "court_metrage" || projet?.format === "immersif_360_vr";
  const criteresFiche = [
    !!projet?.tagline?.trim(),
    !!textes.logline?.trim(),
    !!projet?.format,
    !!projet?.genre_slug,
    ...(court ? [] : [!!projet?.budget_range, !!projet?.target_audience]),
  ];

  return {
    fait: {
      fiche: !!projet?.tagline?.trim() && !!textes.logline?.trim(),
      documents: aVignette,
      personnages: nombrePersonnages > 0,
    },
    pourcent: {
      fiche: arrondi(criteresFiche.filter(Boolean).length, criteresFiche.length),
      documents: arrondi([aVignette, aMoodboard, aScenario].filter(Boolean).length, 3),
      personnages: arrondi(Math.min(nombrePersonnages, 3), 3),
    },
  };
}

export type ProjetAModifier = {
  id: string;
  owner_id: string;
  title: string;
  tagline: string | null;
  tagline_proposee: boolean | null;
  logline: string | null;
  synopsis: string | null;
  format: string | null;
  genre_slug: string | null;
  postures: string[] | null;
  techniques: string[] | null;
  budget_range: string | null;
  target_audience: string | null;
  has_awards: boolean;
  awards_detail: string | null;
};

/**
 * Charge un projet pour le modifier, et vérifie que la personne
 * connectée en a le droit : son auteur, ou l'administration — qui
 * corrige souvent les fiches à la place des auteurs. Sinon, retour à
 * la fiche. La base refuserait l'écriture de toute façon ; on évite
 * surtout d'afficher un formulaire qui ne servirait à rien.
 */
export async function chargerProjetAModifier(id: string, cle: Bloc) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/connexion?next=${hrefBloc(id, cle)}`);

  const [{ data: projet }, { data: admin }] = await Promise.all([
    supabase
      .from("projects")
      .select(
        "id, owner_id, title, tagline, tagline_proposee, format, genre_slug, postures, techniques, budget_range, target_audience, has_awards, awards_detail",
      )
      .eq("id", id)
      .maybeSingle<ProjetAModifier>(),
    supabase.rpc("is_admin"),
  ]);
  if (!projet) notFound();
  // La logline et le synopsis ne se lisent plus en direct dans la table (0532).
  Object.assign(projet, await textesDuProjet(supabase, id));

  const estAdmin = admin === true;
  if (projet.owner_id !== user.id && !estAdmin) redirect(`/projet/${id}`);

  return { supabase, user, projet, estAdmin, pourAutrui: estAdmin && projet.owner_id !== user.id };
}
