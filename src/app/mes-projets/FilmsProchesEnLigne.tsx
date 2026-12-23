import formStyles from "@/components/form.module.css";
import { chargerProjetAModifier } from "@/app/projet/blocs";
import FilmsProches, { type FilmCite } from "@/app/projet/[id]/documents/FilmsProches";

/**
 * Les films ou séries proches dans leur ligne de « Mes projets »
 * (04/12/2026) : l'outil et le texte du bloc « Documents ». Chaque titre
 * s'enregistre aussitôt.
 */
export default async function FilmsProchesEnLigne({ projectId }: { projectId: string }) {
  const { supabase } = await chargerProjetAModifier(projectId, "documents");
  const [{ data: citesBruts }, { data: trouvesBruts }] = await Promise.all([
    supabase
      .from("projet_films_proches")
      .select("id, titre, film_id")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true })
      .returns<{ id: string; titre: string; film_id: number | null }[]>(),
    supabase.rpc("films_proches_cites", { p_project: projectId }),
  ]);
  const details = new Map(
    ((trouvesBruts ?? []) as { film_id: number; annee: number | null; realisateur: string | null }[]).map((f) => [f.film_id, f]),
  );
  const films: FilmCite[] = (citesBruts ?? []).map((c) => ({
    id: c.id,
    titre: c.titre,
    annee: (c.film_id && details.get(c.film_id)?.annee) || null,
    realisateur: (c.film_id && details.get(c.film_id)?.realisateur) || null,
  }));

  return (
    <>
      <p className={formStyles.hint}>
        Cite entre 3 et 6 films ou séries qui se rapprochent de ton projet.
        <br />
        Tape un titre : 3 secondes d&apos;attente pour le trouver dans notre base, choisis-le
        dans la liste ; sinon, ajoute-le tel que tu l&apos;as écrit.
      </p>
      <FilmsProches projectId={projectId} films={films} />
    </>
  );
}
