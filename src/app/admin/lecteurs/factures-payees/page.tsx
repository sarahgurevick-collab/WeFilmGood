import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import NavAdmin from "../../NavAdmin";
import formStyles from "@/components/form.module.css";
import adminStyles from "../../admin.module.css";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import Factures, { SELECTION_FACTURES, versFactures } from "../Factures";
import { ajouterAnciennesFactures } from "./actions";

export const metadata = { title: "Factures payées — WeFilmGood" };

type AncienneFacture = {
  id: string;
  lecteur: string | null;
  annee: number | null;
  mois: number | null;
  // Vide tant que le document n'a pas été déposé (0411).
  fichier: string | null;
  fichier_nom: string;
  reader_id: string | null;
  nature: "facture" | "virement" | "rib";
  fiches: { count: number }[];
  nouvelles: { count: number }[];
};

const NATURES = { facture: "Facture", virement: "Virement", rib: "RIB" };

const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

/**
 * Toutes les factures des lecteurs déjà payées, de tous les lecteurs, la plus
 * récente en tête : ce que Sarah garde en comptabilité (12/12). Une facture
 * quitte « Factures à payer » (Fiches à valider) dès qu'elle est marquée
 * payée ; elle se retrouve ici et sur la fiche de son lecteur.
 *
 * En dessous, les anciennes factures (avant WFG 2) : les documents d'origine
 * que les lecteurs envoyaient, rangés ici pour ne pas les perdre (0410).
 */
export default async function FacturesPayeesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");

  const admin = createAdminClient();
  const { data: facturesBrutes } = admin
    ? await admin
        .from("reader_invoices")
        .select(SELECTION_FACTURES)
        .order("created_at", { ascending: false })
    : { data: null };
  const payees = versFactures(facturesBrutes).filter((f) => f.payee);

  const { data: anciennesBrutes } = admin
    ? await admin
        .from("anciennes_factures_lecteurs")
        .select("id, lecteur, annee, mois, fichier, fichier_nom, reader_id, nature, fiches:legacy_reading_reports(count), nouvelles:reading_reports(count)")
        .order("annee", { ascending: false, nullsFirst: true })
        .order("mois", { ascending: false, nullsFirst: true })
        .order("lecteur")
        .returns<AncienneFacture[]>()
    : { data: null };
  // Les RIB n'ont pas de mois : à la fin, pas en tête avec ce qui reste à classer.
  const anciennes = [
    ...(anciennesBrutes ?? []).filter((a) => a.nature !== "rib"),
    ...(anciennesBrutes ?? []).filter((a) => a.nature === "rib"),
  ];

  // Les documents sont sous clé : un lien valable une heure pour chacun.
  const liens = new Map<string, string>();
  const chemins = anciennes
    .map((a) => a.fichier)
    .filter((c): c is string => Boolean(c));
  if (admin && chemins.length > 0) {
    const { data } = await admin.storage
      .from("factures-lecteurs")
      .createSignedUrls(chemins, 60 * 60);
    for (const d of data ?? [])
      if (d.path && d.signedUrl) liens.set(d.path, d.signedUrl);
  }

  // Tous les lecteurs, pour que le nom se propose dès la première lettre :
  // ceux du nouveau site, puis les anciens qui n'y ont pas de profil.
  const [{ data: actifs }, { data: anciensLecteurs }] = admin
    ? await Promise.all([
        admin
          .from("profile_roles")
          .select("profile:profiles(full_name)")
          .eq("role_slug", "lecteur")
          .returns<{ profile: { full_name: string | null } | null }[]>(),
        admin
          .from("legacy_profiles")
          .select("full_name")
          .eq("role_slug", "lecteur"),
      ])
    : [{ data: null }, { data: null }];
  const noms = new Map<string, string>();
  for (const n of [
    ...(actifs ?? []).map((l) => l.profile?.full_name),
    ...(anciensLecteurs ?? []).map((l) => l.full_name as string | null),
  ]) {
    const nom = n?.trim();
    if (nom && !noms.has(nom.toLowerCase())) noms.set(nom.toLowerCase(), nom);
  }
  const lecteurs = [...noms.values()].sort((a, b) =>
    a.localeCompare(b, "fr", { sensitivity: "base" }),
  );

  const recues = sp.recues != null ? Number(sp.recues) : null;

  return (
    <PageShell
      nav="admin"
      avantTitre={<NavAdmin />}
      title="Factures payées"
      theme="clair"
    >
      {payees.length === 0 ? (
        <p className={formStyles.hint}>Aucune facture.</p>
      ) : (
        <Factures
          factures={payees}
          retour="/admin/lecteurs/factures-payees"
          avecLecteur
        />
      )}

      <h2 className={adminStyles.subhead}>Anciennes factures</h2>

      {recues != null && (
        <p className={formStyles.hint}>
          {Number(sp.ajoutees ?? 0)} ajoutée(s) sur {recues}
          {Number(sp.deja ?? 0) > 0 && `, ${Number(sp.deja)} déjà rangée(s)`}.
        </p>
      )}

      {anciennes.length === 0 ? (
        <p className={formStyles.hint}>Aucune facture.</p>
      ) : (
        <table className={adminStyles.table}>
          <thead>
            <tr>
              <th>Lecteur</th>
              <th>Mois</th>
              <th>Fiches</th>
              <th>Document</th>
              <th>Fichier</th>
            </tr>
          </thead>
          <tbody>
            {anciennes.map((a) => (
              <tr key={a.id}>
                <td>
                  {a.reader_id ? (
                    <Link href={`/admin/lecteurs/${a.reader_id}`}>
                      {a.lecteur ?? "—"}
                    </Link>
                  ) : (
                    (a.lecteur ?? "—")
                  )}
                </td>
                <td>
                  {a.annee
                    ? `${a.mois ? `${MOIS[a.mois - 1]} ` : ""}${a.annee}`
                    : "—"}
                </td>
                <td>{(a.fiches[0]?.count ?? 0) + (a.nouvelles[0]?.count ?? 0) || "—"}</td>
                <td>{NATURES[a.nature]}</td>
                <td>
                  {a.fichier && liens.has(a.fichier) ? (
                    <a
                      href={liens.get(a.fichier)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {a.fichier_nom}
                    </a>
                  ) : (
                    a.fichier_nom
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <form action={ajouterAnciennesFactures} style={{ marginTop: 24, maxWidth: 520 }}>
        <label className={formStyles.field}>
          <span>Lecteur</span>
          <input type="text" name="lecteur" list="lecteurs" autoComplete="off" />
          <datalist id="lecteurs">
            {lecteurs.map((nom) => (
              <option key={nom} value={nom} />
            ))}
          </datalist>
        </label>
        <label className={formStyles.field}>
          <span>Mois</span>
          <input type="month" name="mois" />
        </label>
        <label className={formStyles.field}>
          <span>Facture</span>
          <input type="file" name="fichiers" multiple required />
        </label>
        <button type="submit" className={formStyles.submit}>
          Ajouter
        </button>
      </form>
    </PageShell>
  );
}
