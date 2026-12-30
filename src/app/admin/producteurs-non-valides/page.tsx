import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import { createClient } from "@/lib/supabase/server";
import { nomDuPays } from "@/lib/pays";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";
import PasserProducteur from "./PasserProducteur";

/**
 * Producteurs de WFG 1 classés CinéFan (30/12/2026, Sarah : « Alby James. Il
 * n'est pas du tout cinefan mais producteur », « sors-moi la liste des 100
 * avec société »). La règle du 08/10 a placé en CinéFan les producteurs de
 * WFG 1 jamais validés et sans projet ; elle tranche ici, un par un. Ceux qui
 * ont une société d'abord. Liste : 0518.
 */

type Ligne = {
  profile_id: string;
  nom: string | null;
  email: string | null;
  societe: string | null;
  fonction: string | null;
  ville: string | null;
  pays: string | null;
  inscrit_le: string | null;
  bio: string | null;
  autre_profil: boolean;
};

export default async function ProducteursNonValidesPage() {
  const supabase = await createClient();
  const { data: admin } = await supabase.rpc("is_admin");
  if (admin !== true) redirect("/");

  const { data } = await supabase.rpc("producteurs_non_valides");
  const lignes = (data ?? []) as Ligne[];
  const groupes = [
    { titre: "Avec une société", lignes: lignes.filter((l) => l.societe) },
    { titre: "Sans société", lignes: lignes.filter((l) => !l.societe) },
  ];

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Producteurs non validés" theme="clair">
      {groupes.map((g, i) => {
        const contenu = (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Société</th>
                <th>Lieu</th>
                <th>Inscrit sur WFG 1</th>
                <th>Bio</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {g.lignes.map((l) => {
                const nom = (l.nom ?? "").trim();
                const recherche = [nom, l.societe].filter(Boolean).map((x) => `"${x}"`).join(" ");
                return (
                  <tr key={l.profile_id}>
                    <td>
                      <Link
                        href={`/membres/${l.profile_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontSize: 14, textDecoration: "underline" }}
                      >
                        {nom || "Sans nom"}
                      </Link>
                      {l.email && <div style={{ fontSize: 12, opacity: 0.75 }}>{l.email}</div>}
                      {l.autre_profil && <div style={{ fontSize: 12, color: "#DA2C25" }}>A un autre profil au même nom</div>}
                      {recherche && (
                        <div>
                          <a
                            href={`https://www.google.com/search?q=${encodeURIComponent(recherche)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: 12, opacity: 0.75, textDecoration: "underline" }}
                          >
                            Chercher sur internet
                          </a>
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: 13 }}>
                      {l.societe ?? ""}
                    </td>
                    <td style={{ fontSize: 13 }}>
                      {[l.ville, l.pays ? (nomDuPays(l.pays) ?? l.pays) : null].filter(Boolean).join(", ")}
                    </td>
                    <td style={{ fontSize: 13, whiteSpace: "nowrap" }}>
                      {l.inscrit_le ? new Date(l.inscrit_le).toLocaleDateString("fr-FR") : ""}
                    </td>
                    <td style={{ fontSize: 13, maxWidth: 360, opacity: 0.8 }}>
                      {l.bio ? (l.bio.length > 280 ? `${l.bio.slice(0, 280)}…` : l.bio) : ""}
                    </td>
                    <td>
                      <PasserProducteur profileId={l.profile_id} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        );
        const titre = `${g.titre} (${g.lignes.length})`;
        const styleTitre = { fontSize: 18, margin: "0 0 12px", fontWeight: 700 } as const;
        return i === 0 ? (
          <section key={g.titre} style={{ marginBottom: 40 }}>
            <h2 style={styleTitre}>{titre}</h2>
            {g.lignes.length > 0 && contenu}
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
