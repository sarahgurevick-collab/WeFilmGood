import type { SupabaseClient } from "@supabase/supabase-js";
import { textesDuProjet } from "@/lib/textes-projet";

/**
 * Les lignes de « Mes projets » qui n'ont pas leur coche, par leur titre
 * (04/12/2026, Sarah : sur la fiche projet, « rien ne me dit que je n'ai pas
 * rempli le reste »). Mêmes conditions que les coches de FicheEnLigne et de
 * mes-projets/page.tsx : une règle changée là-bas se change ici.
 */
export async function lignesARemplir(supabase: SupabaseClient, projectId: string): Promise<string[]> {
  const [{ data: projet }, { data: fichiers }, { data: mots }, { count: personnages }, { count: films }, { data: pitch }, { data: parti }, { count: payees }] =
    await Promise.all([
      supabase
        .from("projects")
        .select("postures, techniques")
        .eq("id", projectId)
        .maybeSingle<{ postures: string[] | null; techniques: string[] | null }>(),
      supabase.from("project_files").select("kind").eq("project_id", projectId).returns<{ kind: string }[]>(),
      supabase
        .from("project_keywords")
        .select("theme_auteur")
        .eq("project_id", projectId)
        .eq("source", "demande_auteur")
        .returns<{ theme_auteur: string | null }[]>(),
      supabase.from("characters").select("id", { count: "exact", head: true }).eq("project_id", projectId),
      supabase.from("projet_films_proches").select("id", { count: "exact", head: true }).eq("project_id", projectId),
      supabase
        .from("project_videopitchs")
        .select("videopitch_fr, videopitch_en")
        .eq("project_id", projectId)
        .maybeSingle<{ videopitch_fr: string | null; videopitch_en: string | null }>(),
      // Le scénario parti en lecture n'est plus montré à son auteur : il compte quand même.
      supabase.rpc("scenario_deja_parti_en_lecture", { p_project_id: projectId }),
      // La coche de « Scénario » : le projet envoyé en lecture, pas le PDF déposé (11/12, Sarah).
      supabase
        .from("lecture_demandes")
        .select("id", { count: "exact", head: true })
        .eq("project_id", projectId)
        .eq("status", "payee"),
    ]);
  const genres = (fichiers ?? []).map((f) => f.kind);
  const motsComplets =
    ["styles", "sujets", "univers"].every(
      (t) => (mots ?? []).filter((m) => (m.theme_auteur ?? "sujets") === t).length >= 3,
    ) &&
    (projet?.postures ?? []).length > 0 &&
    (projet?.techniques ?? []).length > 0;
  return [
    !(await textesDuProjet(supabase, projectId)).logline?.trim() && "Logline",
    !motsComplets && "Mots-clés",
    !(genres.includes("moodboard") && (films ?? 0) >= 3) && "Moodboard & références",
    !((personnages ?? 0) > 0) && "Les personnages",
    // Un PDF déposé mais pas parti en lecture allume le point ; une fiche sans PDF est
    // « simplement une fiche projet » et ne l'allume pas (11/12, Sarah).
    genres.includes("scenario") && !(parti === true || (payees ?? 0) > 0) && "Scénario",
    !(pitch?.videopitch_fr || pitch?.videopitch_en) && "Le StoryPitch",
  ].filter((v): v is string => typeof v === "string");
}
