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
 * ont une société d'abord. Liste : 0518. Le même jour, les autres métiers
 * (« Regarde aussi les réalisateurs, comédiens et compositeurs ») : 0519.
 */

type Ligne = {
  profile_id: string;
  metier: string;
  nom: string | null;
  email: string | null;
  societe: string | null;
  fonction: string | null;
  ville: string | null;
  pays: string | null;
  inscrit_le: string | null;
  bio: string | null;
  photo: boolean;
  trace_url: string | null;
  trace_metier: string | null;
  trace_films: string | null;
  trace_sure: boolean;
  trace_homonymes: number | null;
  trace_source: string | null;
  trace_preuve: string | null;
  autre_profil: boolean;
};

const METIERS: Record<string, string> = {
  producer: "Producteur",
  director: "Réalisateur",
  actor: "Comédien",
  composer: "Compositeur",
  editor: "Monteur",
  photodirector: "Directeur photo",
  animator2d3d: "Animateur 2D/3D",
  soundengineer: "Sound designer",
};

export default async function ProducteursNonValidesPage() {
  const supabase = await createClient();
  const { data: admin } = await supabase.rpc("is_admin");
  if (admin !== true) redirect("/");

  const { data, error } = await supabase.rpc("producteurs_non_valides");
  // Une liste qui échoue ne doit pas passer pour une liste vide (30/12 : la
  // page montrait « (0) » partout alors que la base avait coupé la demande).
  if (error) console.error("Professionnels non validés : la liste a échoué", error.message);
  const lignes = (data ?? []) as Ligne[];
  // Le tri (30/12, Sarah : « un tri de ceux que tu trouves facilement sur
  // internet ») : d'abord ceux dont TMDB a une fiche au même nom et au même
  // métier, puis ceux dont la fiche est à regarder, puis le reste par métier.
  const sansTrace = lignes.filter((l) => !l.trace_url);
  const de = (m: string) => sansTrace.filter((l) => l.metier === m);
  const connus = ["producer", "director", "actor", "composer"];
  const groupes = [
    { titre: "Trouvés sur internet", lignes: lignes.filter((l) => l.trace_url && l.trace_sure) },
    { titre: "À regarder : autre métier, plusieurs personnes ou identité incertaine", lignes: lignes.filter((l) => l.trace_url && !l.trace_sure) },
    { titre: "Sans trace · Producteurs avec une société", lignes: de("producer").filter((l) => l.societe) },
    { titre: "Sans trace · Producteurs sans société", lignes: de("producer").filter((l) => !l.societe) },
    { titre: "Sans trace · Réalisateurs", lignes: de("director") },
    { titre: "Sans trace · Comédiens", lignes: de("actor") },
    { titre: "Sans trace · Compositeurs", lignes: de("composer") },
    { titre: "Sans trace · Autres talents", lignes: sansTrace.filter((l) => !connus.includes(l.metier)) },
  ];

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Professionnels non validés" theme="clair">
      {error && (
        <p role="alert" style={{ color: "#DA2C25", fontWeight: 600, marginBottom: 24 }}>
          La liste n’a pas pu être chargée. Recharge la page.
        </p>
      )}
      {groupes.map((g, i) => {
        const contenu = (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Société</th>
                <th>Lieu</th>
                <th>Inscrit sur WFG 1</th>
                <th>Sur internet</th>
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
                      {l.photo && <div style={{ fontSize: 12, opacity: 0.75 }}>A une photo</div>}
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
                    <td style={{ fontSize: 13, maxWidth: 260 }}>
                      {l.trace_url && (
                        <>
                          <a href={l.trace_url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>
                            {l.trace_source === "web" ? "Source" : "Fiche TMDB"}
                          </a>
                          {l.trace_metier && ` · ${l.trace_metier}`}
                          {l.trace_preuve && <div style={{ fontSize: 12, opacity: 0.85 }}>{l.trace_preuve}</div>}
                          {l.trace_films && <div style={{ fontSize: 12, opacity: 0.75 }}>{l.trace_films}</div>}
                          {(l.trace_homonymes ?? 1) > 1 && (
                            <div style={{ fontSize: 12, color: "#DA2C25" }}>{l.trace_homonymes} personnes portent ce nom</div>
                          )}
                        </>
                      )}
                    </td>
                    <td style={{ fontSize: 13, maxWidth: 360, opacity: 0.8 }}>
                      {l.bio ? (l.bio.length > 280 ? `${l.bio.slice(0, 280)}…` : l.bio) : ""}
                    </td>
                    <td>
                      <PasserProducteur profileId={l.profile_id} libelle={METIERS[l.metier] ?? "Talent"} />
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
