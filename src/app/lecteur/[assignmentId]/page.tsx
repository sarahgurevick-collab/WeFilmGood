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
    .in("kind", ["scenario", "vignette"]);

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
