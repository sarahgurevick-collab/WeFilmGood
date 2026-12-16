import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import { createClient } from "@/lib/supabase/server";
import { nomDuPays } from "@/lib/pays";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";
import Trancher from "./Trancher";

/**
 * CinéFans avec un métier (16/12/2026, Sarah : « pas un fichier xls. Un onglet
 * en admin »). Les professionnels de WFG 1 jamais validés, rangés CinéFans le
 * 08/10 : elle décide qui change de catégorie. Une ligne tranchée sort de la
 * liste à la visite suivante. Liste et notes : 0481.
 */

type Ligne = {
  profile_id: string;
  prenom: string | null;
  nom: string | null;
  email: string | null;
  metiers: string[];
  societe: string | null;
  bio: string | null;
  site: string | null;
  ville: string | null;
  pays: string | null;
  equipes: string | null;
  inscrit_le: string;
};

const METIERS: Record<string, string> = {
  producteur: "Producteur",
  realisateur: "Réalisateur",
  scenariste: "Scénariste",
  comedien: "Comédien",
  compositeur: "Compositeur",
  monteur: "Monteur",
  directeur_photo: "Directeur photo",
  sound_designer: "Sound designer",
  animateur_2d_3d: "Animateur 2D/3D",
};

// Une personne à plusieurs métiers n'est que dans le premier groupe qui lui va.
const GROUPES = [
  { titre: "Producteurs", metier: "producteur" },
  { titre: "Réalisateurs", metier: "realisateur" },
  { titre: "Comédiens", metier: "comedien" },
  { titre: "Compositeurs", metier: "compositeur" },
  { titre: "Autres métiers", metier: null },
];

const aUnIndice = (l: Ligne) => Boolean(l.societe || l.bio || l.site || l.equipes);

export default async function CinefansMetierPage() {
  const supabase = await createClient();
  const { data: admin } = await supabase.rpc("is_admin");
  if (admin !== true) redirect("/");

  const { data, error } = await supabase.rpc("cinefans_avec_metier");
  if (error) console.error("CinéFans avec un métier : liste illisible", error.message);
  const lignes = (data ?? []) as Ligne[];
  const groupeDe = (l: Ligne) => GROUPES.find((g) => g.metier && l.metiers.includes(g.metier)) ?? GROUPES[GROUPES.length - 1];

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="CinéFans avec un métier" theme="clair">
      {error && <p>La liste n&apos;a pas pu être lue. Recharge la page.</p>}
      {GROUPES.map((g, i) => {
        // D'abord ceux dont on sait quelque chose, puis les plus récents.
        const siennes = lignes.filter((l) => groupeDe(l) === g).sort((a, b) => Number(aUnIndice(b)) - Number(aUnIndice(a)));
        return (
          <details key={g.titre} open={i === 0} style={{ marginBottom: 32 }}>
            <summary style={{ fontSize: 18, fontWeight: 700, margin: "0 0 12px", cursor: "pointer" }}>
              {g.titre} ({siennes.length})
            </summary>
            {siennes.length > 0 && (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Talent</th>
                    <th>Métiers</th>
                    <th>Indices</th>
                    <th>Catégorie</th>
                  </tr>
                </thead>
                <tbody>
                  {siennes.map((l) => {
                    const nomComplet = [l.prenom, l.nom].filter(Boolean).join(" ").trim();
                    const lieu = [l.ville, l.pays ? (nomDuPays(l.pays) ?? l.pays) : null].filter(Boolean).join(", ");
                    return (
                      <tr key={l.profile_id}>
                        <td>
                          <Link
                            href={`/membres/${l.profile_id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: 14, textDecoration: "underline" }}
                          >
                            {nomComplet || "Sans nom"}
                          </Link>
                          {l.email && <div style={{ fontSize: 12, opacity: 0.75 }}>{l.email}</div>}
                          {nomComplet && (
                            <div>
                              <a
                                href={`https://www.google.com/search?q=${encodeURIComponent(`"${nomComplet}" cinéma`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ fontSize: 12, opacity: 0.75, textDecoration: "underline" }}
                              >
                                Chercher sur internet
                              </a>
                            </div>
                          )}
                        </td>
                        <td style={{ fontSize: 13 }}>{l.metiers.map((m) => METIERS[m] ?? m).join(", ")}</td>
                        <td style={{ fontSize: 13, maxWidth: 340, overflowWrap: "anywhere" }}>
                          {l.societe && <div>Société : {l.societe}</div>}
                          {l.equipes && <div>Équipe : {l.equipes}</div>}
                          {l.site && <div>{l.site}</div>}
                          {l.bio && <div>{l.bio.length > 180 ? `${l.bio.slice(0, 180)}…` : l.bio}</div>}
                          <div style={{ opacity: 0.75 }}>
                            {[lieu, `inscription en ${l.inscrit_le.slice(0, 4)}`].filter(Boolean).join(" · ")}
                          </div>
                        </td>
                        <td>
                          <Trancher profileId={l.profile_id} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </details>
        );
      })}
    </PageShell>
  );
}
