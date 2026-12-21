import Link from "next/link";
import RecapSatisfaction from "@/app/admin/lecteurs/RecapSatisfaction";
import Etoiles from "@/components/Etoiles";
import { noteRetenue } from "@/lib/satisfaction";
import formStyles from "@/components/form.module.css";
import styles from "./lecteur.module.css";
import { etablirFacture } from "./mes-fiches/actions";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";

type Report = {
  id: string;
  score: number | null;
  labellise: boolean;
  status: string;
  payment_status: string;
  invoice_id: string | null;
  facture: { numero: string } | null;
  submitted_at: string;
  project: { title: string } | null;
  rating: { stars: number } | null;
};

const STATUTS: Record<string, string> = {
  // Le lecteur ne voit jamais la validation : pour lui, sa fiche est rendue
  // dès qu'il l'a envoyée.
  soumise: "Rendue",
  validee_admin: "Rendue",
  rejetee_admin: "Rendue",
};

/**
 * Toutes les fiches de lecture du lecteur — celles du nouveau site, avec la
 * case « Facturer », puis celles de l'ancien — dans des zones qui défilent
 * quand la liste est longue. Affichée sur /lecteur et sur /lecteur/mes-fiches.
 */
export default async function FichesDuLecteur({
  supabase,
  userId,
  lienProjets = false,
}: {
  supabase: SupabaseClient;
  userId: string;
  lienProjets?: boolean;
}) {
  const { data: reports } = await supabase
    .from("reading_reports")
    .select(
      "id, score, labellise, status, payment_status, submitted_at, invoice_id, project:projects(title), rating:reading_report_ratings(stars), facture:reader_invoices(numero)",
    )
    .eq("reader_id", userId)
    .order("submitted_at", { ascending: false })
    .returns<Report[]>();

  // Les fiches écrites sur WFG 1, rattachées par l'ancien numéro de compte.
  // La table n'est lisible que de l'administration : on la lit côté serveur,
  // pour ce seul lecteur, et on n'en sort que le titre, la date et la note.
  const { data: moi } = await supabase
    .from("profiles")
    .select("legacy_user_id")
    .eq("id", userId)
    .maybeSingle<{ legacy_user_id: number | null }>();
  const service = createAdminClient();
  const { data: anciennes } =
    service && moi?.legacy_user_id != null
      ? await service
          .from("legacy_reading_reports")
          .select(
            "legacy_review_id, final_mark, read_at, statut, author_rating, facturable_le, invoice_id, payee_le, project:projects(title), facture:reader_invoices(numero)",
          )
          .eq("reader_legacy_id", moi.legacy_user_id)
          // Rédigées (1) comme validées (2) : c'est un mémo de ce qu'il a lu,
          // une fiche pas encore validée par Sarah y figure déjà (20/11,
          // Simon Desimpel : ses 5 fiches de novembre manquaient).
          .in("statut", [1, 2])
          .order("read_at", { ascending: false })
          .returns<
            {
              legacy_review_id: number;
              final_mark: number | null;
              read_at: string | null;
              statut: number;
              author_rating: number | null;
              facturable_le: string | null;
              invoice_id: string | null;
              payee_le: string | null;
              project: { title: string } | null;
              facture: { numero: string } | null;
            }[]
          >()
      : { data: null };
  const lectures = anciennes ?? [];
  // Les anciennes fiches jamais réglées, débloquées par l'administration
  // (0408) : elles se cochent avec celles du nouveau site.
  const aFacturer = lectures.filter(
    (f) => f.facturable_le && (f.invoice_id || !f.payee_le),
  );

  const notes = [
    ...(reports ?? []).map((r) => noteRetenue(r.rating?.stars, r.status === "validee_admin")),
    ...lectures.map((f) => noteRetenue(f.author_rating, f.statut === 2)),
  ];

  return (
    <>
      {/* La satisfaction des auteurs, en barres (04/11, Sarah). */}
      {notes.length > 0 && (
        <>
          <h2 className={styles.subhead}>Satisfaction des auteurs</h2>
          <RecapSatisfaction notes={notes} />
        </>
      )}
      {(reports ?? []).length === 0 && aFacturer.length === 0 ? (
        <p className={formStyles.hint}>
          Aucune fiche rédigée pour l&apos;instant.{" "}
          {lienProjets && <Link href="/lecteur">Voir mes projets attribués</Link>}
        </p>
      ) : (
        <form action={etablirFacture}>
          <div className={styles.defile}>
          <table className={`${styles.table} ${styles.tableGrand}`}>
            <thead>
              <tr>
                <th>Facturer</th>
                <th>Projet</th>
                <th>Date</th>
                <th>Note</th>
                <th>Statut</th>
                <th>Satisfaction auteur</th>
                <th>Rémunération</th>
              </tr>
            </thead>
            <tbody>
              {(reports ?? []).map((r) => (
                <tr
                  key={r.id}
                  className={r.invoice_id || r.payment_status === "payee" ? styles.paid : undefined}
                >
                  <td>
                    {r.invoice_id ? (
                      <span className={formStyles.hint}>
                        {r.facture?.numero}
                      </span>
                    ) : r.status === "validee_admin" && r.payment_status === "due" ? (
                      <input type="checkbox" name="report_id" value={r.id} />
                    ) : (
                      <span className={formStyles.hint}>—</span>
                    )}
                  </td>
                  <td>
                    <Link href={`/lecteur/fiche/${r.id}`}>
                      {r.project?.title ?? "—"}
                    </Link>
                    {r.labellise && (
                      <span className={styles.badge}>Labellisé</span>
                    )}
                  </td>
                  <td>
                    {new Date(r.submitted_at).toLocaleDateString("fr-FR")}
                  </td>
                  <td>{r.score ?? "—"} / 200</td>
                  <td>{STATUTS[r.status] ?? r.status}</td>
                  <td className={styles.emojiCellule}><Etoiles note={noteRetenue(r.rating?.stars, r.status === "validee_admin")} /></td>
                  <td>{r.payment_status === "payee" ? "Payée" : "Due"}</td>
                </tr>
              ))}
              {aFacturer.map((f) => (
                <tr
                  key={`ancienne-${f.legacy_review_id}`}
                  className={f.invoice_id ? styles.paid : undefined}
                >
                  <td>
                    {f.invoice_id ? (
                      <span className={formStyles.hint}>
                        {f.facture?.numero}
                      </span>
                    ) : (
                      <input
                        type="checkbox"
                        name="ancienne_id"
                        value={f.legacy_review_id}
                      />
                    )}
                  </td>
                  <td>{f.project?.title ?? "—"}</td>
                  <td>
                    {f.read_at
                      ? new Date(f.read_at).toLocaleDateString("fr-FR")
                      : "—"}
                  </td>
                  <td>{f.final_mark ?? "—"} / 200</td>
                  <td>{STATUTS.validee_admin}</td>
                  <td className={styles.emojiCellule}><Etoiles note={noteRetenue(f.author_rating, f.statut === 2)} /></td>
                  <td>{f.payee_le ? "Payée" : "Due"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>

          <p className={formStyles.hint} style={{ marginTop: 16 }}>
            Coche les fiches à facturer. Celles qui portent déjà un numéro ont
            été facturées : elles ne peuvent pas l&apos;être une seconde fois.
          </p>
          {/* Le titre du document se choisit ici, en cliquant (11/12) : sur
              le document lui-même, il ne reste plus rien à valider. */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <button
              type="submit"
              name="type"
              value="facture"
              className={formStyles.submit}
            >
              Établir ma facture
            </button>
            <button
              type="submit"
              name="type"
              value="note_honoraires"
              className={formStyles.submit}
            >
              Établir ma note d&apos;honoraires
            </button>
          </div>
        </form>
      )}

      {lectures.length > 0 && (
        <>
          {/* Un mémo : si un projet lui semble familier, le lecteur vérifie ici
              (Cmd+F) qu'il l'a déjà lu. Titre, date, note — jamais l'auteur. */}
          <h2 className={styles.subhead}>
            Mes lectures sur l&apos;ancien site
          </h2>
          <p className={formStyles.hint}>
            {lectures.length} projets lus. Pour retrouver un titre : Cmd+F
            (Ctrl+F sur PC).
          </p>
          <div className={styles.defile}>
          <table className={`${styles.table} ${styles.tableGrand}`}>
            <thead>
              <tr>
                <th>Projet</th>
                <th>Lu le</th>
                <th>Ma note</th>
                <th>Satisfaction auteur</th>
              </tr>
            </thead>
            <tbody>
              {lectures.map((f) => (
                <tr key={f.legacy_review_id}>
                  <td>{f.project?.title ?? "Projet supprimé"}</td>
                  <td>
                    {f.read_at
                      ? new Date(f.read_at).toLocaleDateString("fr-FR")
                      : "—"}
                  </td>
                  <td>{f.final_mark ?? "—"}</td>
                  <td className={styles.emojiCellule}><Etoiles note={noteRetenue(f.author_rating, f.statut === 2)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}

    </>
  );
}
