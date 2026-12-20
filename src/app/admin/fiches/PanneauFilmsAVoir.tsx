import { prenomAvantNom } from "@/lib/nom-realisateur";
import formStyles from "@/components/form.module.css";
import { createClient } from "@/lib/supabase/server";
import { chargerFilmsAVoir } from "@/app/projet/[id]/FilmsAVoir";
import FilmsProchesEnDessous from "./FilmsProchesEnDessous";
import {
  ajouterFilmAVoir,
  commenterFilmAVoir,
  retirerFilmAVoir,
  retirerFilmCite,
  retirerRealisateurCite,
} from "./films-a-voir-actions";

/**
 * Réservé à l'administration (Sarah, 22/11) : les mots-clés du projet, les
 * films que les lecteurs ont cités dans leurs fiches (celles de WFG 1 lues le
 * 22/11 ; celles de WFG 2 repérées toutes seules dans les dix minutes qui
 * suivent le dépôt, scripts/reperer-films-cites.py, 02/12), les réalisateurs
 * cités (gardés « en mémoire », sans leurs films), et la liste
 * « Films à voir » que l'auteur verra sous ses fiches (seulement si elle
 * n'est pas vide).
 */
export default async function PanneauFilmsAVoir({ projectId, retour }: { projectId: string; retour: string }) {
  const supabase = await createClient();
  const [films, { data: mk }, { data: cites }, { data: reals }, { data: series }] = await Promise.all([
    chargerFilmsAVoir(supabase, projectId),
    supabase.from("project_keywords").select("keywords(label_fr)").eq("project_id", projectId),
    supabase.from("films_cites").select("tmdb_id, extrait").eq("project_id", projectId),
    supabase
      .from("realisateurs_cites")
      .select("realisateur, extrait")
      .eq("project_id", projectId)
      .order("realisateur")
      .returns<{ realisateur: string; extrait: string | null }[]>(),
    // Les séries citées, et les films sans numéro TMDB (0359, 02/12).
    supabase
      .rpc("oeuvres_citees_du_projet", { p_project: projectId })
      .returns<{ film_id: number; titre: string; annee: number | null; realisateur: string | null; serie: boolean; extrait: string | null }[]>(),
  ]);
  const mots = ((mk ?? []) as unknown as { keywords: { label_fr: string } | null }[])
    .map((m) => m.keywords?.label_fr ?? "")
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "fr"));

  // Les films cités par les lecteurs : un par film de la base, hors ceux déjà choisis.
  const ids = (cites ?? []).map((c) => c.tmdb_id);
  const { data: fc } = ids.length
    ? await supabase.rpc("films_par_tmdb", { p_ids: ids })
    : { data: [] };
  const dejaChoisis = new Set(films.map((f) => f.film_id));
  const citesFilms = new Map<number, { id: number; tmdb: number | null; serie?: boolean; titre: string; annee: number | null; realisateur: string | null; extrait: string | null }>();
  for (const f of fc ?? []) {
    if (f.tmdb_id == null || citesFilms.has(f.tmdb_id) || dejaChoisis.has(f.id)) continue;
    citesFilms.set(f.tmdb_id, {
      id: f.id,
      tmdb: f.tmdb_id,
      titre: f.titre_affiche ?? f.titre,
      annee: f.annee_sortie ?? f.annee_agrement,
      realisateur: f.realisateur,
      extrait: (cites ?? []).find((c) => c.tmdb_id === f.tmdb_id)?.extrait ?? null,
    });
  }

  // Les séries rejoignent la même liste (clé négative : pas de numéro TMDB).
  for (const o of (series as unknown as { film_id: number; titre: string; annee: number | null; realisateur: string | null; serie: boolean; extrait: string | null }[] | null) ?? []) {
    if (dejaChoisis.has(o.film_id)) continue;
    citesFilms.set(-o.film_id, { id: o.film_id, tmdb: null, serie: o.serie, titre: o.titre, annee: o.annee, realisateur: o.realisateur, extrait: o.extrait });
  }

  return (
    <section style={{ marginTop: 32 }}>
      <h2>Films à voir</h2>
      <p className={formStyles.hint}>
        Réservé à l&apos;administration. L&apos;auteur voit « Nous te suggérons ces films pour nourrir ton projet. » sous ses fiches seulement
        si tu y as mis un film.
      </p>

      <p style={{ margin: "12px 0 4px" }}>
        <strong>Mots-clés du projet :</strong>{" "}
        {mots.length ? mots.join(", ") : "aucun"}
      </p>
      <div style={{ margin: "0 0 12px" }}>
        <FilmsProchesEnDessous projectId={projectId} />
      </div>

      {films.length > 0 && (
        <ul style={{ paddingLeft: 18 }}>
          {films.map((f) => (
            <li key={f.id} style={{ marginBottom: 12 }}>
              <strong>{f.titre}</strong>{" "}
              <span className={formStyles.hint}>{[f.annee, prenomAvantNom(f.realisateur)].filter(Boolean).join(" · ")}</span>
              <form action={commenterFilmAVoir} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
                <input type="hidden" name="id" value={f.id} />
                <input type="hidden" name="retour" value={retour} />
                <input
                  name="commentaire"
                  defaultValue={f.commentaire ?? ""}
                  placeholder="Pourquoi ce film (facultatif)"
                  style={{ flex: "1 1 320px" }}
                />
                <button type="submit" className={formStyles.submit}>Enregistrer</button>
                <button type="submit" formAction={retirerFilmAVoir} className={formStyles.submit}>Retirer</button>
              </form>
            </li>
          ))}
        </ul>
      )}

      {citesFilms.size > 0 && (
        <>
          <p style={{ margin: "16px 0 4px" }}>
            <strong>Films cités par les lecteurs dans leurs fiches :</strong>
          </p>
          <ul style={{ paddingLeft: 18 }}>
            {[...citesFilms.values()].map((f) => (
              <li key={f.id} style={{ marginBottom: 6 }}>
                <strong>{f.titre}</strong>{" "}
                <span className={formStyles.hint}>{[f.serie ? "série" : null, f.annee, prenomAvantNom(f.realisateur)].filter(Boolean).join(" · ")}</span>
                {f.extrait && <span style={{ display: "block", fontSize: 13 }}>« {f.extrait} »</span>}
                <form action={ajouterFilmAVoir} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <input type="hidden" name="project_id" value={projectId} />
                  <input type="hidden" name="film_id" value={f.id} />
                  <input type="hidden" name="tmdb_id" value={f.tmdb ?? ""} />
                  <input type="hidden" name="retour" value={retour} />
                  <button type="submit" className={formStyles.submit}>Ajouter aux films à voir</button>
                  {/* Repéré à tort : il quitte la liste (02/12). */}
                  <button type="submit" formAction={retirerFilmCite} className={formStyles.submit}>Retirer</button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}

      {(reals ?? []).length > 0 && (
        <>
          <p style={{ margin: "16px 0 4px" }}>
            <strong>Réalisateurs cités par les lecteurs dans leurs fiches :</strong>
          </p>
          <ul style={{ paddingLeft: 18 }}>
            {(reals ?? []).map((r) => (
              <li key={r.realisateur} style={{ marginBottom: 6 }}>
                <strong>{prenomAvantNom(r.realisateur)}</strong>
                {r.extrait && <span style={{ display: "block", fontSize: 13 }}>« {r.extrait} »</span>}
                <form action={retirerRealisateurCite}>
                  <input type="hidden" name="project_id" value={projectId} />
                  <input type="hidden" name="realisateur" value={r.realisateur} />
                  <input type="hidden" name="retour" value={retour} />
                  <button type="submit" className={formStyles.submit}>Retirer</button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
