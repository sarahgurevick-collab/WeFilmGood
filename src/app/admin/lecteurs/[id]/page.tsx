import Link from "next/link";
import JaugeSatisfaction from "@/components/JaugeSatisfaction";
import { positionDepuisCinq } from "@/lib/satisfaction";
import { notFound, redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { LANGUES_PAR_DEFAUT, nomDeLangue } from "@/lib/langues";
import { nomDuPays } from "@/lib/pays";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import adminStyles from "../../admin.module.css";
import NavAdmin from "../../NavAdmin";
import { prendreLaPlace } from "../../profils/prise-de-place";
import RecapSatisfaction from "../RecapSatisfaction";
import Factures, { SELECTION_FACTURES, versFactures } from "../Factures";
import { photoNette } from "@/lib/photo";

/**
 * La fiche d'un lecteur, pour l'administration : toutes ses fiches de
 * lecture — celles du nouveau site et celles reprises de WFG 1, pour
 * mémoire — et ses factures. C'est le lecteur qui coche les fiches à se
 * faire payer et établit sa facture ; ici, on la marque payée.
 */

const VOYANTS: Record<string, string> = {
  vert: "Disponible",
  orange: "Peu disponible",
  rouge: "Indisponible",
};

const FORMATS_LECTEUR: [string, string][] = [
  ["long_metrage", "LM"],
  ["court_metrage", "CM"],
  ["serie", "Séries"],
  ["immersif_360_vr", "360/VR"],
];

const STATUTS: Record<string, string> = {
  soumise: "À valider",
  validee_admin: "Publiée",
  rejetee_admin: "Rejetée",
};

export default async function FicheLecteurPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");

  const admin = createAdminClient();
  if (!admin) redirect("/admin/lecteurs");

  const [
    { data: profil },
    { data: role },
    { data: lecteur },
    { data: compte },
    { data: contact },
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("full_name, legacy_user_id, avatar_url, country, city")
      .eq("id", id)
      .maybeSingle(),
    admin
      .from("profile_roles")
      .select("role_slug")
      .eq("profile_id", id)
      .eq("role_slug", "lecteur")
      .maybeSingle(),
    admin
      .from("reader_profiles")
      .select("availability_status, tarif_cents, formats, langues")
      .eq("profile_id", id)
      .maybeSingle(),
    admin.auth.admin.getUserById(id),
    admin.from("profile_private_details").select("phone, address, postal_code").eq("profile_id", id).maybeSingle(),
  ]);
  if (!profil) notFound();
  // Un ancien lecteur devenu auteur (Marc Berthier) n'a plus le rôle, mais
  // ses fiches et leurs factures se consultent toujours ici.
  if (!role) {
    const { count } =
      profil.legacy_user_id != null
        ? await admin
            .from("legacy_reading_reports")
            .select("legacy_review_id", { count: "exact", head: true })
            .eq("reader_legacy_id", profil.legacy_user_id)
        : { count: 0 };
    if (!count) notFound();
  }

  const [{ data: nouvelles }, { data: anciennes }, { data: facturesBrutes }] =
    await Promise.all([
      admin
        .from("reading_reports")
        .select(
          "id, score, status, payment_status, submitted_at, facture:reader_invoices(numero), ancienne_facture:anciennes_factures_lecteurs(fichier_nom), project:projects(id, title), rating:reading_report_ratings(stars)",
        )
        .eq("reader_id", id)
        .order("submitted_at", { ascending: false })
        .returns<
          {
            id: string;
            score: number | null;
            status: string;
            payment_status: string;
            submitted_at: string;
            facture: { numero: string } | null;
            ancienne_facture: { fichier_nom: string } | null;
            project: { id: string; title: string } | null;
            rating: { stars: number } | null;
          }[]
        >(),
      profil.legacy_user_id != null
        ? admin
            .from("legacy_reading_reports")
            .select(
              "legacy_review_id, final_mark, read_at, statut, author_rating, facturable_le, payee_le, facture:reader_invoices(numero), ancienne_facture:anciennes_factures_lecteurs(fichier_nom), project:projects(id, title)",
            )
            .eq("reader_legacy_id", profil.legacy_user_id)
            .neq("statut", 0)
            .order("read_at", { ascending: false })
            .returns<
              {
                legacy_review_id: number;
                final_mark: number | null;
                read_at: string | null;
                statut: number;
                author_rating: number | null;
                facturable_le: string | null;
                payee_le: string | null;
                facture: { numero: string } | null;
                ancienne_facture: { fichier_nom: string } | null;
                project: { id: string; title: string } | null;
              }[]
            >()
        : Promise.resolve({ data: [] }),
      admin
        .from("reader_invoices")
        .select(SELECTION_FACTURES)
        .eq("reader_id", id)
        .order("created_at", { ascending: false }),
    ]);

  const tarif = (lecteur?.tarif_cents ?? 1500) / 100;

  return (
    <PageShell nav="admin"
      avantTitre={<NavAdmin />}
      eyebrow="Lecteur"
      title={profil.full_name ?? "Lecteur"}
      theme="clair"
    >
      {/* Ses informations, comme sur l'écran de WFG 1 (04/11, Sarah), sans le genre. */}
      <div className={adminStyles.lecteurInfos}>
        {profil.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoNette(profil.avatar_url) ?? undefined} alt="" className={adminStyles.lecteurPhoto} />
        ) : (
          <span className={adminStyles.lecteurPhotoVide}>
            {(profil.full_name ?? "?").trim().charAt(0).toUpperCase()}
          </span>
        )}
        <dl className={adminStyles.lecteurListe}>
          <dt>Email</dt>
          <dd>{compte.user?.email ?? "—"}</dd>
          <dt>Tél</dt>
          <dd>{contact?.phone ?? "—"}</dd>
          <dt>Adresse</dt>
          <dd>
            {[contact?.address, [contact?.postal_code, profil.city].filter(Boolean).join(" ")].filter(Boolean).join(", ") || "—"}
          </dd>
          <dt>Pays</dt>
          <dd>{nomDuPays(profil.country) ?? profil.country ?? "—"}</dd>
          <dt>Langues</dt>
          <dd>{(lecteur?.langues ?? LANGUES_PAR_DEFAUT).map((c: string) => nomDeLangue(c) ?? c).join(", ") || "—"}</dd>
          <dt>Formats</dt>
          <dd>
            {lecteur?.formats == null
              ? "Tous"
              : FORMATS_LECTEUR.filter(([v]) => lecteur.formats!.includes(v))
                  .map(([, l]) => l)
                  .join(", ") || "Aucun"}
          </dd>
        </dl>
      </div>
      <p className={formStyles.hint}>
        {VOYANTS[lecteur?.availability_status ?? "vert"]}{" "}
        · {tarif} € par fiche ·{" "}
        {(nouvelles ?? []).length + (anciennes ?? []).length} fiches au total
      </p>
      <form action={prendreLaPlace} style={{ marginTop: 8 }}>
        <input type="hidden" name="profile_id" value={id} />
        <button type="submit" className={adminStyles.linkButton}>
          Voir son espace, comme lui
        </button>
      </form>

      <h2 className={adminStyles.subhead}>Satisfaction des auteurs</h2>
      <RecapSatisfaction
        notes={[...(nouvelles ?? []).map((f) => f.rating?.stars), ...(anciennes ?? []).map((f) => positionDepuisCinq(f.author_rating))]}
      />

      <h2 className={adminStyles.subhead}>Fiches du nouveau site</h2>
      {(nouvelles ?? []).length === 0 ? (
        <p className={formStyles.hint}>
          Aucune fiche rendue sur le nouveau site pour l&apos;instant. Chaque
          fiche publiée apparaîtra ici, avec une case à cocher pour la marquer
          payée.
        </p>
      ) : (
        <table className={`${adminStyles.table} ${adminStyles.tableLecteur}`}>
          <thead>
            <tr>
              <th>Rémunération</th>
              <th>Projet</th>
              <th>Rendue le</th>
              <th>Note</th>
              <th>Satisfaction auteur</th>
              <th>Statut</th>
              <th>Facture</th>
            </tr>
          </thead>
          <tbody>
            {(nouvelles ?? []).map((f) => (
              <tr key={f.id}>
                <td>
                  {f.payment_status === "payee"
                    ? "✓ Payée"
                    : f.payment_status === "due"
                      ? "Due"
                      : "—"}
                </td>
                <td>
                  {f.project ? (
                    <Link href={`/projet/${f.project.id}`}>
                      {f.project.title}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td>{new Date(f.submitted_at).toLocaleDateString("fr-FR")}</td>
                <td>{f.score ?? "—"}</td>
                <td className={adminStyles.emojiCellule} title={f.rating ? `${f.rating.stars} sur 4` : undefined}>
                  <JaugeSatisfaction position={f.rating?.stars} />
                </td>
                <td>
                  <Link href={`/admin/fiches/${f.id}`}>
                    {STATUTS[f.status] ?? f.status}
                  </Link>
                </td>
                <td>
                  {f.facture?.numero ?? f.ancienne_facture?.fichier_nom ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 className={adminStyles.subhead}>Factures</h2>
      <p className={formStyles.hint}>
        Le lecteur coche lui-même, dans son espace, les fiches qu&apos;il veut
        se faire payer, puis établit sa facture. Elle apparaît ici : ouvre-la,
        règle-la, puis « Marquer payée ».
      </p>
      <Factures
        factures={versFactures(facturesBrutes)}
        retour={`/admin/lecteurs/${id}`}
        avecLecteur={false}
      />

      <h2 className={adminStyles.subhead}>Fiches de l&apos;ancien site</h2>
      {(anciennes ?? []).length === 0 ? (
        <p className={formStyles.hint}>
          Aucune fiche reprise de l&apos;ancien site.
        </p>
      ) : (
        <>
          <p className={formStyles.hint}>
            {(anciennes ?? []).some((f) => f.facturable_le) ? (
              <>
                {(anciennes ?? []).length} fiches. Celles marquées «&nbsp;Due&nbsp;»
                sont à mettre par le lecteur sur sa facture, celles marquées
                «&nbsp;✓ Payée&nbsp;» sont sur une facture réglée. Les autres
                sont là pour mémoire.
              </>
            ) : (
              <>
                {(anciennes ?? []).length} fiches, réglées sur l&apos;ancien
                site : pour mémoire, sans paiement à suivre ici.
              </>
            )}
          </p>
          <table className={`${adminStyles.table} ${adminStyles.tableLecteur}`}>
            <thead>
              <tr>
                <th>Date</th>
                <th>Projet</th>
                <th>Note</th>
                <th>Satisfaction auteur</th>
                <th>Rémunération</th>
                <th>Facture</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(anciennes ?? []).map((f) => (
                <tr key={f.legacy_review_id}>
                  <td>
                    {f.read_at
                      ? new Date(f.read_at).toLocaleDateString("fr-FR")
                      : "—"}
                  </td>
                  <td>
                    {f.project ? (
                      <Link href={`/projet/${f.project.id}`}>
                        {f.project.title}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>{f.final_mark ?? "—"}</td>
                  <td className={adminStyles.emojiCellule} title={positionDepuisCinq(f.author_rating) ? `Note de l'auteur : ${positionDepuisCinq(f.author_rating)} sur 4` : undefined}><JaugeSatisfaction position={positionDepuisCinq(f.author_rating)} /></td>
                  <td>
                    {f.payee_le ? "✓ Payée" : f.facturable_le ? "Due" : "—"}
                  </td>
                  <td>
                    {f.ancienne_facture ? (
                      <Link href="/admin/lecteurs/factures-payees">
                        {f.ancienne_facture.fichier_nom}
                      </Link>
                    ) : (
                      (f.facture?.numero ?? "—")
                    )}
                  </td>
                  <td>
                    <Link
                      href={`/admin/fiches/ancienne/${f.legacy_review_id}`}
                      className={adminStyles.linkButton}
                    >
                      {f.statut === 1 ? "À relire" : "Lire la fiche"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </PageShell>
  );
}
