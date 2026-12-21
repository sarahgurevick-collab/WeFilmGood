import Link from "next/link";
import Etoiles from "@/components/Etoiles";
import RoueEtoiles from "@/components/RoueEtoiles";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import styles from "./fiche.module.css";
import FicheContent from "@/components/FicheContent";
import { createClient } from "@/lib/supabase/server";
import { rateReport } from "./actions";

type Report = {
  report_id: string;
  content: string | null;
  score: number | null;
  labellise: boolean;
  reader_first_name: string | null;
  submitted_at: string;
};

export default async function FicheLecturePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/connexion?next=/projet/${id}/fiche-lecture`);
  }

  // La fonction ne renvoie la fiche qu'au titulaire du projet, et
  // uniquement le prénom du lecteur : son identité complète n'est
  // jamais exposée à l'auteur.
  const { data: reportRows } = await supabase.rpc("get_project_reading_report", {
    p_project_id: id,
  });

  const report = ((reportRows ?? []) as Report[])[0];

  if (!report) {
    return (
      <PageShell eyebrow="Fiche de lecture" title="Pas encore disponible">
        <p className={formStyles.hint}>
          Aucune fiche de lecture validée pour ce projet pour l&apos;instant.{" "}
          <Link href={`/projet/${id}`}>Retour au projet</Link>.
        </p>
      </PageShell>
    );
  }

  const { data: rating } = await supabase
    .from("reading_report_ratings")
    .select("stars")
    .eq("reading_report_id", report.report_id)
    .maybeSingle();

  return (
    <PageShell eyebrow="Fiche de lecture" title={`Analyse par ${report.reader_first_name ?? "un lecteur"}`}>
      <p className={formStyles.hint}>
        Rendue le {new Date(report.submitted_at).toLocaleDateString("fr-FR")}
        {/* La note sur 200 seulement si le projet est labellisé (24/11, Sarah). */}
        {report.labellise && ` · Note ${report.score ?? "—"} / 200 · Projet labellisé WFG`}
      </p>

      <div className={styles.content}>
        <FicheContent html={report.content} />
      </div>

      <h2 className={styles.subhead}>Ta satisfaction</h2>

      <form key={rating?.stars ?? 0} className={formStyles.form} action={rateReport}>
        <input type="hidden" name="report_id" value={report.report_id} />
        <input type="hidden" name="project_id" value={id} />
        {/* Sans note, la phrase de Sarah (21/12/2026). */}
        <p className={formStyles.hint}>
          {rating ? (
            <>Tu as attribué <Etoiles note={rating.stars} taille={20} /> à cette fiche de lecture.</>
          ) : (
            <>Cette analyse ne vous convainc pas tout à fait ? Donnez-nous votre avis en toute simplicité en modifiant la note.</>
          )}
        </p>
        <div className={formStyles.field}>
          {/* Sans note, la roue est à 5 (21/12/2026, Sarah). */}
          <RoueEtoiles actuelle={rating?.stars ?? 5} />
        </div>
      </form>

      <p className={formStyles.linkRow} style={{ marginTop: 32 }}>
        <Link href={`/projet/${id}`}>Retour au projet</Link>
      </p>
    </PageShell>
  );
}
