import { redirect } from "next/navigation";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { createClient } from "@/lib/supabase/server";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";
import { deciderMotDemande } from "./actions";

/**
 * Les mots-clés demandés par les auteurs (05/12/2026, Sarah : « la
 * vérification en admin c'est plus pour les fautes d'orthographe et
 * vérifier que la demande n'est pas du grand n'importe quoi »). Le mot est
 * déjà dans la barre de l'auteur, en gris ; il devient un vrai mot-clé à
 * l'acceptation (orthographe et thème corrigeables ici).
 */

type Ligne = {
  id: number;
  label: string;
  theme: string | null;
  project_id: string;
  titre: string;
  auteur: string | null;
  demande_le: string;
};

const THEMES: Record<string, string> = {
  styles: "Sous-genres & styles",
  sujets: "Sujets & personnages",
  univers: "Univers & Lieux",
};

export default async function MotsDemandesPage() {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");

  const { data } = await supabase.rpc("mots_cles_demandes_liste");
  const lignes = (data ?? []) as Ligne[];

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Mots demandés" theme="clair">
      {lignes.length === 0 ? (
        <p className={formStyles.hint}>Aucun mot en attente.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Mot demandé</th>
              <th>Projet</th>
              <th>Auteur</th>
              <th>Date</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.id}>
                <td>
                  <form action={deciderMotDemande} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <input type="hidden" name="id" value={l.id} />
                    <input name="label" defaultValue={l.label} className={formStyles.input} style={{ minWidth: 220 }} />
                    <select name="theme" defaultValue={l.theme ?? "sujets"} className={formStyles.input}>
                      {Object.entries(THEMES).map(([cle, titre]) => (
                        <option key={cle} value={cle}>
                          {titre}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className={formStyles.submit}>
                      Accepter
                    </button>
                  </form>
                </td>
                <td>
                  <Link href={`/projet/${l.project_id}`}>{l.titre}</Link>
                </td>
                <td>{l.auteur ?? "—"}</td>
                <td>{new Date(l.demande_le).toLocaleDateString("fr-FR")}</td>
                <td>
                  <form action={deciderMotDemande}>
                    <input type="hidden" name="id" value={l.id} />
                    <input type="hidden" name="refuser" value="1" />
                    <button type="submit" className={styles.navLien} style={{ background: "none", border: 0, cursor: "pointer" }}>
                      Refuser
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </PageShell>
  );
}
