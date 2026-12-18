import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import NavAdmin from "../NavAdmin";
import formStyles from "@/components/form.module.css";
import adminStyles from "../admin.module.css";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import Factures, { SELECTION_FACTURES, versFactures } from "../lecteurs/Factures";

/**
 * Les fiches rendues par les lecteurs, à relire avant publication — l'une
 * des deux pages « à valider » dont Sarah se sert tous les jours, avec les
 * profils. Rien d'autre : la rémunération se suit par lecteur (certains
 * lisent bénévolement).
 */

// Le format et l'auteur du projet, pour savoir d'un coup d'œil ce qu'on
// valide (21/11, Sarah). Mêmes abréviations que « Projets en attente ».
type ProjetFiche = {
  id: string;
  title: string;
  format: string | null;
  owner: { full_name: string | null } | null;
};

const FORMATS_COURTS: Record<string, string> = {
  long_metrage: "LM",
  court_metrage: "CM",
  serie: "TV",
  immersif_360_vr: "VR",
  documentaire: "Doc",
};

const formatCourt = (format: string | null | undefined) =>
  format ? (FORMATS_COURTS[format] ?? format) : "—";

type PendingReport = {
  id: string;
  score: number | null;
  labellise: boolean;
  submitted_at: string;
  project: ProjetFiche | null;
  reader: { full_name: string | null } | null;
};

export default async function FichesAValiderPage() {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");

  const { data: pendingReports } = await supabase
    .from("reading_reports")
    .select(
      "id, score, labellise, submitted_at, project:projects(id, title, format, owner:profiles!projects_owner_id_fkey(full_name)), reader:profiles!reading_reports_reader_id_fkey(full_name)",
    )
    .eq("status", "soumise")
    .order("submitted_at", { ascending: true })
    .returns<PendingReport[]>();

  // La note que Sarah a mise dans son brouillon (Enregistrer), s'il y en a
  // un : c'est celle de la fiche ouverte et celle qui sera publiée. La liste
  // montrait celle du lecteur, d'où 139 ici et 140 sur la fiche (18/12, Sarah :
  // « Normalement cela devrait être la même note »).
  const idsEnAttente = (pendingReports ?? []).map((r) => r.id);
  const { data: brouillons } = idsEnAttente.length
    ? await supabase
        .from("fiches_brouillons_admin")
        .select("reading_report_id, score")
        .in("reading_report_id", idsEnAttente)
        .returns<{ reading_report_id: string; score: number | null }[]>()
    : { data: null };
  const noteBrouillon = new Map(
    (brouillons ?? [])
      .filter((b) => b.score != null)
      .map((b) => [b.reading_report_id, b.score as number]),
  );
  const noteAffichee = (r: PendingReport) => noteBrouillon.get(r.id) ?? r.score;

  // Les fiches de WFG 1 rendues mais pas encore relues (statut 1, migration
  // 0071). Elles se relisent sur l'ancien site jusqu'à la bascule : on les
  // montre ici pour que la file d'attente soit complète.
  const admin = createAdminClient();
  const { data: ficheesWfg1 } = admin
    ? await admin
        .from("legacy_reading_reports")
        .select(
          "legacy_review_id, read_at, final_mark, reader_legacy_id, project:projects(id, title, format, owner:profiles!projects_owner_id_fkey(full_name))",
        )
        .eq("statut", 1)
        .order("read_at", { ascending: false })
        .returns<
          {
            legacy_review_id: number;
            read_at: string | null;
            final_mark: number | null;
            reader_legacy_id: number | null;
            project: ProjetFiche | null;
          }[]
        >()
    : { data: null };
  const idsLecteursWfg1 = [
    ...new Set(
      (ficheesWfg1 ?? [])
        .map((f) => f.reader_legacy_id)
        .filter((id): id is number => id != null),
    ),
  ];
  const { data: lecteursWfg1 } =
    admin && idsLecteursWfg1.length
      ? await admin
          .from("legacy_profiles")
          .select("legacy_user_id, full_name")
          .in("legacy_user_id", idsLecteursWfg1)
      : { data: null };
  // Le nom se cherche d'abord dans les comptes de WFG 2 (legacy_user_id),
  // puis dans les anciens comptes : une lectrice entrée après la copie des
  // anciens comptes n'est que dans profiles (Maeva Gay, 30/11).
  const { data: lecteursWfg2 } =
    admin && idsLecteursWfg1.length
      ? await admin
          .from("profiles")
          .select("legacy_user_id, full_name")
          .in("legacy_user_id", idsLecteursWfg1)
      : { data: null };
  const nomLecteurWfg1 = new Map<number, string>(
    (lecteursWfg1 ?? []).map((l) => [l.legacy_user_id, l.full_name]),
  );
  for (const l of lecteursWfg2 ?? []) {
    if (l.legacy_user_id != null && l.full_name) nomLecteurWfg1.set(l.legacy_user_id, l.full_name);
  }

  // Les factures des lecteurs à payer (27/09) : déplacées ici depuis
  // l'ancienne page Lecteurs — on valide une fiche, puis on paie.
  const { data: facturesBrutes } = admin
    ? await admin.from("reader_invoices").select(SELECTION_FACTURES).order("created_at", { ascending: false })
    : { data: null };
  const aPayer = versFactures(facturesBrutes).filter((f) => !f.payee);

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Fiches à valider" theme="clair">
      <h2 className={adminStyles.subhead}>Factures à payer</h2>
      {aPayer.length === 0 ? (
        <p className={formStyles.hint}>Aucune facture en attente de paiement.</p>
      ) : (
        <Factures factures={aPayer} retour="/admin/fiches-a-valider" avecLecteur />
      )}
      <p className={formStyles.hint}>
        <Link href="/admin/lecteurs/factures-payees">Factures payées</Link>
      </p>

      <h2 className={adminStyles.subhead}>Fiches à valider</h2>
      {(pendingReports ?? []).length === 0 &&
      (ficheesWfg1 ?? []).length === 0 ? (
        <p className={formStyles.hint}>Aucune fiche à valider.</p>
      ) : (
        <table className={adminStyles.table}>
          <thead>
            <tr>
              <th>Projet</th>
              <th>Auteur</th>
              <th>Format</th>
              <th>Lecteur</th>
              <th>Note</th>
              <th>Rendue le</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {(pendingReports ?? []).map((r) => (
              <tr key={r.id}>
                <td>
                  {r.project ? (
                    <Link href={`/projet/${r.project.id}`}>
                      {r.project.title}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td>{r.project?.owner?.full_name ?? "—"}</td>
                <td>{formatCourt(r.project?.format)}</td>
                <td>{r.reader?.full_name ?? "—"}</td>
                <td>
                  {noteAffichee(r) ?? "—"} / 200
                  {(noteAffichee(r) ?? 0) > 150 && (
                    <span className={adminStyles.badge}>Labellise</span>
                  )}
                </td>
                <td>{new Date(r.submitted_at).toLocaleDateString("fr-FR")}</td>
                <td>
                  <Link
                    href={`/admin/fiches/${r.id}`}
                    className={adminStyles.linkButton}
                  >
                    Ouvrir et publier
                  </Link>
                </td>
              </tr>
            ))}
            {(ficheesWfg1 ?? []).map((f) => (
              <tr key={`wfg1-${f.legacy_review_id}`}>
                <td>
                  {f.project ? (
                    <Link href={`/projet/${f.project.id}`}>
                      {f.project.title}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td>{f.project?.owner?.full_name ?? "—"}</td>
                <td>{formatCourt(f.project?.format)}</td>
                <td>
                  {(f.reader_legacy_id != null &&
                    nomLecteurWfg1.get(f.reader_legacy_id)) ||
                    "—"}
                </td>
                <td>{f.final_mark ?? "—"} / 200</td>
                <td>
                  {f.read_at
                    ? new Date(f.read_at).toLocaleDateString("fr-FR")
                    : "—"}
                </td>
                <td>
                  <Link
                    href={`/admin/fiches/ancienne/${f.legacy_review_id}`}
                    className={adminStyles.linkButton}
                  >
                    À relire sur WFG 1
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </PageShell>
  );
}
