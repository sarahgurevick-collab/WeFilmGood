import { notFound, redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { choisirTypeFacture, noterFacture } from "./actions";
import styles from "./facture.module.css";

type Facture = {
  id: string;
  numero: string;
  tarif_cents: number;
  created_at: string;
  reader_id: string;
  note: string | null;
  type_document: "facture" | "note_honoraires";
};

/** Les deux titres possibles du document, au choix du lecteur (21/11). */
const TITRES = {
  facture: "Facture lecture",
  note_honoraires: "Note d’honoraires lecture",
} as const;

type Ligne = { id: string; submitted_at: string; project: { title: string } | null };

/**
 * La facture d'un lecteur, prête à imprimer ou à enregistrer en PDF.
 *
 * Les coordonnées sont reprises du profil : un lecteur qui les corrige
 * une fois n'a plus à les retaper à chaque facture.
 */
export default async function FacturePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/connexion?next=/lecteur/factures/${id}`);

  const { data: facture } = await supabase
    .from("reader_invoices")
    .select("id, numero, tarif_cents, created_at, reader_id, note, type_document")
    .eq("id", id)
    .maybeSingle<Facture>();

  if (!facture) notFound();

  const [{ data: lignes }, { data: profil }, { data: prive }] = await Promise.all([
    supabase
      .from("reading_reports")
      .select("id, submitted_at, project:projects(title)")
      .eq("invoice_id", id)
      .order("submitted_at")
      .returns<Ligne[]>(),
    supabase
      .from("profiles")
      .select("full_name, city, country")
      .eq("id", facture.reader_id)
      .maybeSingle<{ full_name: string | null; city: string | null; country: string | null }>(),
    supabase
      .from("profile_private_details")
      .select("address, postal_code")
      .eq("profile_id", facture.reader_id)
      .maybeSingle<{ address: string | null; postal_code: string | null }>(),
  ]);

  // Les anciennes fiches (WFG 1) portées sur cette facture : leur table
  // n'est lisible que de l'administration, on la lit donc côté serveur —
  // la facture, elle, vient d'être lue avec les droits du visiteur.
  const service = createAdminClient();
  const { data: anciennes } = service
    ? await service
        .from("legacy_reading_reports")
        .select("legacy_review_id, read_at, project:projects(title)")
        .eq("invoice_id", id)
        .order("read_at")
        .returns<
          { legacy_review_id: number; read_at: string | null; project: { title: string } | null }[]
        >()
    : { data: null };
  const toutes = [
    ...(anciennes ?? []).map((a) => ({
      id: `ancienne-${a.legacy_review_id}`,
      date: a.read_at,
      titre: a.project?.title ?? "—",
    })),
    ...(lignes ?? []).map((l) => ({
      id: l.id,
      date: l.submitted_at as string | null,
      titre: l.project?.title ?? "—",
    })),
  ];

  const nb = toutes.length;
  const total = (nb * facture.tarif_cents) / 100;
  const euros = (c: number) => (c / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2 });

  return (
    <PageShell eyebrow="Espace lecteur" title={TITRES[facture.type_document] ?? TITRES.facture} theme="clair">
      {/* Le document est fait dès qu'il s'affiche : on le dit, pour que le
          lecteur ne cherche pas un bouton « valider » (11/12). Ne s'imprime
          pas ; seul le lecteur lui-même le voit. */}
      {user.id === facture.reader_id && (
        <p className={styles.confirmation}>
          {facture.type_document === "note_honoraires"
            ? "Ta note d’honoraires est enregistrée : WeFilmGood l’a reçue, tu n’as rien à envoyer."
            : "Ta facture est enregistrée : WeFilmGood l’a reçue, tu n’as rien à envoyer."}
        </p>
      )}
      <div className={styles.entete}>
        <div>
          <strong>{profil?.full_name ?? "—"}</strong>
          {prive?.address && (
            <>
              <br />
              {prive.address}
            </>
          )}
          {(prive?.postal_code || profil?.city) && (
            <>
              <br />
              {[prive?.postal_code, profil?.city].filter(Boolean).join(" ")}
            </>
          )}
          {profil?.country && (
            <>
              <br />
              {profil.country}
            </>
          )}
        </div>
        <div className={styles.destinataire}>
          <span className={formStyles.hint}>Facturé à</span>
          <br />
          <strong>La Maison des Scénaristes</strong>
          <br />
          WeFilmGood
          <br />
          Association loi 1901
          <br />
          33 avenue Laplace
          <br />
          94110 Arcueil
        </div>
      </div>

      <p className={formStyles.hint}>
        Établie le{" "}
        {new Date(facture.created_at).toLocaleDateString("fr-FR", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
      </p>

      <table className={styles.table}>
        <thead>
          <tr>
            <th>Projet analysé</th>
            <th>Fiche rendue le</th>
            <th className={styles.nombre}>Montant</th>
          </tr>
        </thead>
        <tbody>
          {toutes.map((l) => (
            <tr key={l.id}>
              <td>{l.titre}</td>
              <td>{l.date ? new Date(l.date).toLocaleDateString("fr-FR") : "—"}</td>
              <td className={styles.nombre}>{euros(facture.tarif_cents)} €</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2}>
              <strong>
                Total — {nb} fiche{nb > 1 ? "s" : ""} de lecture
              </strong>
            </td>
            <td className={styles.nombre}>
              <strong>{total.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</strong>
            </td>
          </tr>
        </tfoot>
      </table>

      <p className={styles.mentionTva}>
        (Non assujetti à la TVA conformément à l&apos;article 293B du CGI)
      </p>

      {facture.note && <p className={styles.note}>{facture.note}</p>}

      <div className={styles.horsImpression}>
        <form action={noterFacture}>
          <input type="hidden" name="facture_id" value={facture.id} />
          <label className={formStyles.field}>
            <span>Complément d&apos;information (facultatif)</span>
            <textarea name="note" rows={3} defaultValue={facture.note ?? ""} />
            <span className={formStyles.hint}>
              Ce texte figurera sur la facture. Enregistre-le avant de
              l&apos;imprimer ou de l&apos;enregistrer en PDF.
            </span>
          </label>
          <button type="submit" className={formStyles.submit}>
            Enregistrer le complément
          </button>
        </form>

        <p className={formStyles.hint} style={{ marginTop: 20 }}>
          Pour en garder une copie : imprime cette page et choisis
          «&nbsp;Enregistrer au format PDF&nbsp;» comme destination.
        </p>

        {/* S'il s'est trompé de titre en établissant son document. */}
        {user.id === facture.reader_id && (
          <form action={choisirTypeFacture} style={{ marginTop: 12 }}>
            <input type="hidden" name="facture_id" value={facture.id} />
            <button
              type="submit"
              name="type"
              value={facture.type_document === "note_honoraires" ? "facture" : "note_honoraires"}
              className={styles.changerTitre}
            >
              {facture.type_document === "note_honoraires"
                ? "Changer en facture"
                : "Changer en note d’honoraires"}
            </button>
          </form>
        )}
      </div>
    </PageShell>
  );
}
