import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { createClient } from "@/lib/supabase/server";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";
import TrierDecor from "./TrierDecor";

/**
 * Les types de lieux de Film France à trier (02/01/2027, Sarah : « Prépare la
 * liste »). Elle a enregistré elle-même leur page de recherche ; les mots que
 * « Décors & lieux » ne propose pas encore attendent ici, les plus fournis en
 * décors d'abord. Accepté, un mot est proposé aux auteurs. Liste : 0533.
 */

type Ligne = {
  id: number;
  label: string;
  nb: number;
  deja_mot: boolean;
  statut: "a_voir" | "accepte" | "refuse";
  range_dans: string | null;
};

const THEMES: Record<string, string> = {
  styles: "Sous-genres & styles",
  sujets: "Sujets & personnages",
  univers: "Univers",
};

export default async function DecorsFilmFrancePage() {
  const supabase = await createClient();
  const { data: admin } = await supabase.rpc("is_admin");
  if (admin !== true) redirect("/");

  const { data } = await supabase.rpc("decors_film_france_liste");
  const lignes = (data ?? []) as Ligne[];
  const groupes = [
    { titre: "À trier", lignes: lignes.filter((l) => l.statut === "a_voir") },
    { titre: "Acceptés", lignes: lignes.filter((l) => l.statut === "accepte") },
    { titre: "Refusés", lignes: lignes.filter((l) => l.statut === "refuse") },
  ];

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Décors Film France" theme="clair">
      {groupes.map((g, i) => {
        const contenu = (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Mot</th>
                <th>Décors chez Film France</th>
                <th>Déjà sur le site</th>
              </tr>
            </thead>
            <tbody>
              {g.lignes.map((l) => (
                <tr key={l.id}>
                  <td>
                    <TrierDecor id={l.id} labelInitial={l.label} dejaMot={l.deja_mot} statutInitial={l.statut} />
                  </td>
                  <td style={{ fontSize: 13 }}>{l.nb.toLocaleString("fr-FR")}</td>
                  <td style={{ fontSize: 13 }}>
                    {l.deja_mot ? (l.range_dans ? (THEMES[l.range_dans] ?? l.range_dans) : "Oui, sans thème") : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        );
        const titre = `${g.titre} (${g.lignes.length})`;
        const styleTitre = { fontSize: 18, margin: "0 0 12px", fontWeight: 700 } as const;
        // Seul le premier groupe est ouvert : les deux autres sont de l'archive.
        return i === 0 ? (
          <section key={g.titre} style={{ marginBottom: 40 }}>
            <h2 style={styleTitre}>{titre}</h2>
            {g.lignes.length > 0 ? contenu : <p className={formStyles.hint}>Aucun mot en attente.</p>}
          </section>
        ) : (
          <details key={g.titre} style={{ marginBottom: 40 }}>
            <summary style={{ ...styleTitre, cursor: "pointer" }}>{titre}</summary>
            {g.lignes.length > 0 && contenu}
          </details>
        );
      })}
    </PageShell>
  );
}
