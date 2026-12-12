import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import NavAdmin from "../../NavAdmin";
import formStyles from "@/components/form.module.css";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import Factures, { SELECTION_FACTURES, versFactures } from "../Factures";

export const metadata = { title: "Factures payées — WeFilmGood" };

/**
 * Toutes les factures des lecteurs déjà payées, de tous les lecteurs, la plus
 * récente en tête : ce que Sarah garde en comptabilité (12/12). Une facture
 * quitte « Factures à payer » (Fiches à valider) dès qu'elle est marquée
 * payée ; elle se retrouve ici et sur la fiche de son lecteur.
 */
export default async function FacturesPayeesPage() {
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
    </PageShell>
  );
}
