import { prenomAvantNom } from "@/lib/nom-realisateur";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import styles from "../lecteur.module.css";
import { createClient } from "@/lib/supabase/server";
import EditeurFiche from "./EditeurFiche";
import { sanitizeFiche } from "@/lib/sanitize";
import { submitReadingReport } from "./actions";
import ScoreSlider from "./ScoreSlider";
import { prenomsDesAuteurs } from "@/lib/prenom-auteur";
import { nomDeLangue } from "@/lib/langues";
import { lienPdfAuLieuDe } from "@/lib/coffre";
import { createAdminClient } from "@/lib/supabase/admin";
import { afficheDuFilm, filmsCitesReconnus } from "@/lib/affiches-films";
import { ordonnerPersonnages } from "@/app/projet/[id]/ordre-personnages";

type Assignment = {
  id: string;
  status: string;
  draft_content: string | null;
  project: { id: string; title: string; format: string | null; language: string | null } | null;
};

export default async function RedactionFichePage({
  params,
  searchParams,
}: {
  params: Promise<{ assignmentId: string }>;
  searchParams: Promise<{ erreur?: string }>;
}) {
  const { assignmentId } = await params;
  const { erreur } = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/connexion?next=/lecteur/${assignmentId}`);
  }

  const { data: assignment } = await supabase
    .from("reading_assignments")
    .select("id, status, draft_content, project:projects(id, title, format, language)")
    .eq("id", assignmentId)
    .eq("reader_id", user.id)
    .maybeSingle<Assignment>();

  if (!assignment || !assignment.project) {
    redirect("/lecteur");
  }

  const { data: existing } = await supabase
    .from("reading_reports")
    .select("id")
    .eq("assignment_id", assignmentId)
    .maybeSingle();

  if (existing) {
    redirect("/lecteur/mes-fiches");
  }

  const { data: files } = await supabase
    .from("project_files")
    .select("storage_path, original_name, kind")
    .eq("project_id", assignment.project.id)
    .in("kind", ["scenario", "vignette", "moodboard"]);

  const scenario = files?.find((f) => f.kind === "scenario");
  // La même image que sur « Mes lectures » (16/11, Sarah).
  const cheminImage = (files ?? []).filter((f) => f.kind === "vignette").at(-1)?.storage_path;
  const { data: imageSignee } = cheminImage
    ? await supabase.storage.from("project-media").createSignedUrl(cheminImage, 60 * 60)
    : { data: null };
  const prenomAuteur = (await prenomsDesAuteurs([assignment.project.id])).get(assignment.project.id);
  let lireUrl: string | null = null;
  let telechargerUrl: string | null = null;

  if (scenario) {
    // Deux liens signés : l'un s'ouvre dans le navigateur, l'autre force
    // l'enregistrement du fichier.
    const [lecture, telechargement] = await Promise.all([
      supabase.storage.from("scenarios").createSignedUrl(scenario.storage_path, 60 * 60),
      supabase.storage.from("scenarios").createSignedUrl(scenario.storage_path, 60 * 60, {
        download: scenario.original_name ?? "scenario.pdf",
      }),
    ]);
    lireUrl = lienPdfAuLieuDe(lecture.data?.signedUrl, scenario.storage_path);
    telechargerUrl = lienPdfAuLieuDe(telechargement.data?.signedUrl, scenario.storage_path, {
      telecharger: scenario.original_name ?? "scenario.pdf",
    });
  }

  // Le moodboard, les références et les personnages du projet, à consulter
  // pendant la lecture (11/12, Sarah : « Rendre visible le moodboard et les
  // Références aux lecteurs pour qu'ils puissent les consulter »). Le lecteur
  // est celui de cette lecture (vérifié plus haut) : le serveur lit pour lui
  // les références et les personnages, que la base réserve au porteur.
  const lectureOuverte = ["proposee", "en_cours", "rendue"].includes(assignment.status);
  const admin = lectureOuverte ? createAdminClient() : null;
  const [{ data: referencesBrutes }, { data: personnagesBruts }] = admin
    ? await Promise.all([
        admin
          .from("projet_films_proches")
          .select("titre, film:films_cnc(annee_sortie, annee_agrement, realisateur)")
          .eq("project_id", assignment.project.id)
          .order("created_at", { ascending: true })
          .returns<
            { titre: string; film: { annee_sortie: number | null; annee_agrement: number | null; realisateur: string | null } | null }[]
          >(),
        admin
          .from("characters")
          .select("id, name, actor_name, photo_path, photo_x, photo_y, character_type, gender, biography, legacy_id, created_at")
          .eq("project_id", assignment.project.id)
          .returns<
            {
              id: string;
              name: string;
              actor_name: string | null;
              photo_path: string | null;
              photo_x: number | null;
              photo_y: number | null;
              character_type: string | null;
              gender: string | null;
              biography: string | null;
              legacy_id: string | null;
              created_at: string;
            }[]
          >(),
      ])
    : [{ data: null }, { data: null }];
  // L'affiche de chaque film cité, quand il en a une (12/12, Sarah) : même
  // ordre que les références, servie par la même adresse que la fiche projet.
  const affiches =
    admin && referencesBrutes?.length
      ? await Promise.all(
          (await filmsCitesReconnus(admin, assignment.project.id)).map(
            async (f) => f.filmId != null && (await afficheDuFilm(admin, f.filmId, true)) !== null,
          ),
        )
      : [];
  const projetId = assignment.project.id;
  const references = (referencesBrutes ?? []).map((r, n) => ({
    titre: r.titre,
    detail: [r.film?.annee_sortie ?? r.film?.annee_agrement, prenomAvantNom(r.film?.realisateur)].filter(Boolean).join(" · "),
    affiche: affiches[n] ? `/api/films/affiche-inspiration?projet=${projetId}&n=${n}` : null,
  }));
  const personnages = ordonnerPersonnages(personnagesBruts ?? []);
  const cheminsImages = [
    ...(files ?? []).filter((f) => f.kind === "moodboard").map((f) => f.storage_path),
    ...personnages.map((c) => c.photo_path).filter((c): c is string => Boolean(c)),
  ];
  const { data: imagesSignees } = cheminsImages.length
    ? await (admin ?? supabase).storage.from("project-media").createSignedUrls(cheminsImages, 60 * 60)
    : { data: null };
  const urlImage = new Map<string, string>();
  for (const s of imagesSignees ?? []) if (s.path && s.signedUrl) urlImage.set(s.path, s.signedUrl);
  const moodboard = (files ?? [])
    .filter((f) => f.kind === "moodboard")
    .map((f) => urlImage.get(f.storage_path))
    .filter((u): u is string => Boolean(u));

  return (
    <PageShell eyebrow="Fiche de lecture" title={assignment.project.title} theme="clair">
      {imageSignee?.signedUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageSignee.signedUrl} alt="" className={styles.image} style={{ marginBottom: 12 }} />
      )}
      <p className={formStyles.hint}>
        {[assignment.project.format, nomDeLangue(assignment.project.language), prenomAuteur ? `de ${prenomAuteur}` : null]
          .filter(Boolean)
          .join(" · ")}
      </p>

      {lireUrl ? (
        <div className={styles.actions} style={{ marginTop: 20 }}>
          <a
            href={lireUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={formStyles.submit}
          >
            Lire en ligne
          </a>
          {telechargerUrl && (
            <a href={telechargerUrl} className={styles.choixBouton}>
              Télécharger le texte
            </a>
          )}
        </div>
      ) : (
        <p className={formStyles.hint}>Aucun document PDF n&apos;est rattaché à ce projet.</p>
      )}

      {moodboard.length > 0 && (
        <>
          <h2 className={styles.subhead}>Moodboard</h2>
          <div className={styles.moodboard}>
            {moodboard.map((u) => (
              <a key={u} href={u} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" loading="lazy" />
              </a>
            ))}
          </div>
        </>
      )}
      {references.length > 0 && (
        <>
          <h2 className={styles.subhead}>Références</h2>
          <ul className={styles.references}>
            {references.map((r, i) => (
              <li key={i}>
                {r.affiche ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.affiche} alt="" loading="lazy" />
                ) : (
                  <span className={styles.sansAffiche} aria-hidden="true" />
                )}
                <strong>{r.titre}</strong>
                {r.detail && <span>{r.detail}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      {personnages.length > 0 && (
        <>
          <h2 className={styles.subhead}>Les personnages</h2>
          <ul className={styles.personnages}>
            {personnages.map((c) => (
              <li key={c.id}>
                {c.photo_path && urlImage.get(c.photo_path) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={urlImage.get(c.photo_path)}
                    alt=""
                    loading="lazy"
                    style={{ objectPosition: `${c.photo_x ?? 50}% ${c.photo_y ?? 50}%` }}
                  />
                )}
                <div>
                  <strong>{c.name}</strong>
                  {c.biography?.trim() && <p>{c.biography.trim()}</p>}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <form className={formStyles.form} action={submitReadingReport} style={{ marginTop: 32 }}>
        <input type="hidden" name="assignment_id" value={assignment.id} />
        <input type="hidden" name="project_id" value={assignment.project.id} />
        {erreur && <p className={formStyles.error}>{erreur}</p>}

        <div className={formStyles.field}>
          <span>Analyse du projet</span>
          <EditeurFiche
            assignmentId={assignment.id}
            brouillon={sanitizeFiche(assignment.draft_content ?? "")}
          />
          <span className={formStyles.hint}>
            Tu peux rédiger sous Word et coller ici : la mise en forme
            est conservée.
          </span>
        </div>

        <p className={formStyles.hint}>
          Au-delà de 150, la fiche labellise le projet. Elle devra ensuite être
          validée définitivement par un membre de l&apos;équipe de la Maison des
          Scénaristes/WeFilmGood.
        </p>

        <ScoreSlider
          bouton={
            <button type="submit" className={formStyles.submit}>
              Soumettre la fiche
            </button>
          }
        />
      </form>
    </PageShell>
  );
}
