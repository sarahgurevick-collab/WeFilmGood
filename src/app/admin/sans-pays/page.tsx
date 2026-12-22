import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import { createClient } from "@/lib/supabase/server";
import { nomDuPays } from "@/lib/pays";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";
import PoserPays from "./PoserPays";
import PoserBio from "./PoserBio";

/**
 * Profils sans pays (09/12/2026, Sarah : « Je préfère avoir un onglet dans
 * admin comme cela je remplis de temps en temps, dès que je peux quelques
 * minutes par ci par là », plutôt qu'un fichier dans les exports).
 * Le pays est celui où le talent habite : elle en a besoin pour ses
 * sélections, et le globe s'en sert. Les porteurs d'un projet d'abord.
 * Les indices sont montrés, jamais posés d'office. Liste : 0395.
 */

type Ligne = {
  profile_id: string;
  prenom: string | null;
  nom: string | null;
  email: string | null;
  telephone: string | null;
  projets: string | null;
  en_equipe: boolean;
  pays_origine: string | null;
  ville: string | null;
  bio: string | null;
};

// Fins d'adresse qui ne disent rien d'un pays (.co, .me, .io…), comme pour le globe (0345).
const FINS_MUETTES = new Set(["CO", "ME", "IO", "TV", "FM", "AI", "CC", "EU", "TO", "WS", "LY", "GG", "NU"]);

function indices(l: Ligne): string[] {
  const liste: string[] = [];
  const fin = l.email?.toLowerCase().match(/\.([a-z]{2})$/)?.[1]?.toUpperCase();
  if (fin && !FINS_MUETTES.has(fin)) liste.push(`Adresse en .${fin.toLowerCase()}`);
  if (l.telephone) liste.push(l.telephone);
  if (l.pays_origine) liste.push(`Pays d'origine : ${nomDuPays(l.pays_origine) ?? l.pays_origine}`);
  return liste;
}

export default async function SansPaysPage() {
  const supabase = await createClient();
  const { data: admin } = await supabase.rpc("is_admin");
  if (admin !== true) redirect("/");

  const { data } = await supabase.rpc("profils_sans_pays");
  const lignes = (data ?? []) as Ligne[];
  const groupes = [
    { titre: "Porteurs d'un projet", lignes: lignes.filter((l) => l.projets) },
    { titre: "Membres d'une équipe", lignes: lignes.filter((l) => !l.projets && l.en_equipe) },
    { titre: "Autres profils", lignes: lignes.filter((l) => !l.projets && !l.en_equipe) },
  ];

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Profils sans pays" theme="clair">
      {groupes.map((g, i) => {
        // Seul le premier groupe est ouvert : les deux autres sont longs.
        const contenu = (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Talent</th>
                <th>Projets</th>
                <th>Indices</th>
                <th>Ville et pays</th>
                <th>Bio</th>
              </tr>
            </thead>
            <tbody>
              {g.lignes.map((l) => {
                const nomComplet = [l.prenom, l.nom].filter(Boolean).join(" ").trim();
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
                    <td style={{ fontSize: 13 }}>{l.projets ?? ""}</td>
                    <td style={{ fontSize: 13 }}>
                      {indices(l).map((x) => (
                        <div key={x}>{x}</div>
                      ))}
                    </td>
                    <td>
                      <PoserPays profileId={l.profile_id} villeConnue={l.ville} />
                    </td>
                    <td>
                      <PoserBio profileId={l.profile_id} bioConnue={l.bio} />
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
