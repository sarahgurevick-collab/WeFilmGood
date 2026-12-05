import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { createClient } from "@/lib/supabase/server";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";
import { corrigerMot } from "./actions";

/**
 * Les mots-clés de WFG 1 qui semblent mal écrits (05/12/2026, Sarah :
 * « Si tu en trouves de mal orthographié, tu les mets dans une page »).
 * Les autres mots de WFG 1 sont déjà dans la ligne « Mots-clés » des
 * auteurs (migration 0367). Ceux-ci y entrent dès qu'ils sont corrigés ou
 * gardés tels quels. Si la correction existe déjà comme mot-clé, les
 * fiches passent sur ce mot-là.
 */

type Ligne = { keyword_id: number; mot: string; correction: string; theme: string; fiches: number };

const THEMES: Record<string, string> = {
  styles: "Sous-genres & styles",
  sujets: "Sujets & personnages",
  univers: "Univers & Lieux",
};

export default async function MotsACorrigerPage() {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");

  const { data } = await supabase.rpc("mots_wfg1_a_corriger_liste");
  const lignes = (data ?? []) as Ligne[];

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Mots à corriger" theme="clair">
      <p className={formStyles.hint}>
        {lignes.length} mots-clés de WFG 1 semblent mal écrits. Corrigé ou gardé tel quel, un mot entre dans la
        ligne « Mots-clés » des fiches qui l&apos;avaient.
      </p>
      {lignes.length === 0 ? (
        <p className={formStyles.hint}>Tous les mots sont corrigés.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Mot de WFG 1</th>
              <th>Correction</th>
              <th>Fiches</th>
              <th>Thème</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.keyword_id}>
                <td>{l.mot}</td>
                <td>
                  <form action={corrigerMot} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input type="hidden" name="keyword_id" value={l.keyword_id} />
                    <input name="correction" defaultValue={l.correction} className={formStyles.input} style={{ minWidth: 220 }} />
                    <button type="submit" className={formStyles.submit}>
                      Corriger
                    </button>
                  </form>
                </td>
                <td>{l.fiches}</td>
                <td>{THEMES[l.theme] ?? l.theme}</td>
                <td>
                  <form action={corrigerMot}>
                    <input type="hidden" name="keyword_id" value={l.keyword_id} />
                    <input type="hidden" name="garder" value="1" />
                    <button type="submit" className={styles.navLien} style={{ background: "none", border: 0, cursor: "pointer" }}>
                      Garder tel quel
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
