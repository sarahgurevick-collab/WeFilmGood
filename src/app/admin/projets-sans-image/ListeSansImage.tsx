import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { estAdresseFictive } from "@/lib/sans-adresse";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";

/**
 * Les projets sans image de présentation (24/11, Sarah : « plus pratique
 * qu'un export xls qui ne reste pas à jour »). Sans image, un projet
 * n'est visible ni dans les Galaxies ni dans la recherche (0076) : cette
 * liste dit lesquels, toujours à jour. D'abord les projets sélectionnés
 * ou à bandeau (sa priorité du 01/11), puis ceux qui ont un videopitch,
 * puis les plus récents.
 *
 * La liste vient de la fonction projets_sans_image (0329), réservée à
 * l'administration : elle donne aussi l'adresse de l'auteur.
 */

type Ligne = {
  id: string;
  title: string;
  format: string | null;
  bandeau: string | null;
  a_videopitch: boolean;
  created_at: string;
  owner_id: string;
  auteur: string | null;
  email: string | null;
  selections: string | null;
};

const FORMATS: Record<string, string> = {
  long_metrage: "Long métrage",
  court_metrage: "Court métrage",
  serie: "Série",
  immersif_360_vr: "Format immersif",
};

/** La base ne renvoie que 1 000 lignes par demande : on lit par tranches. */
async function toutLire(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Ligne[]> {
  const tranche = 1000;
  const lignes: Ligne[] = [];
  for (let debut = 0; ; debut += tranche) {
    const { data } = await supabase.rpc("projets_sans_image").range(debut, debut + tranche - 1);
    const lot = (data ?? []) as Ligne[];
    lignes.push(...lot);
    if (lot.length < tranche) return lignes;
  }
}

/**
 * De quoi parle chaque projet (04/12, Sarah : « Pour trouver une image,
 * il me faudrait la logline ») : la logline, à défaut l'accroche, à
 * défaut le début du synopsis. Lu par paquets de 200 projets.
 */
async function lireResumes(ids: string[]): Promise<Map<string, string>> {
  const admin = createAdminClient() ?? (await createClient());
  const resumes = new Map<string, string>();
  const paquets: string[][] = [];
  for (let i = 0; i < ids.length; i += 200) paquets.push(ids.slice(i, i + 200));
  const lots = await Promise.all(
    paquets.map((paquet) =>
      admin
        .from("projects")
        .select("id, logline, tagline, synopsis")
        .in("id", paquet)
        .returns<{ id: string; logline: string | null; tagline: string | null; synopsis: string | null }[]>(),
    ),
  );
  for (const { data } of lots) {
    for (const p of data ?? []) {
      const synopsis = (p.synopsis ?? "").trim();
      const texte =
        (p.logline ?? "").trim() ||
        (p.tagline ?? "").trim() ||
        (synopsis.length > 400 ? `${synopsis.slice(0, 400)}…` : synopsis);
      if (texte) resumes.set(p.id, texte);
    }
  }
  return resumes;
}

/**
 * La liste, entière (« Projets sans image ») ou réduite aux projets
 * sélectionnés ou à bandeau (« Sélectionnés sans image », 27/11, Sarah :
 * « je préfère travailler avec un onglet en admin » plutôt qu'un export).
 */
/** Pour chercher sans tenir compte des accents ni des majuscules. */
function aPlat(texte: string): string {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export default async function ListeSansImage({
  seulementSelectionnes = false,
  q = "",
}: {
  seulementSelectionnes?: boolean;
  q?: string;
}) {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");

  const tous = await toutLire(supabase);
  const estSelectionne = (l: Ligne) => Boolean(l.selections || l.bandeau);
  const liste = seulementSelectionnes ? tous.filter(estSelectionne) : tous;
  // Recherche rapide (05/12, Sarah : retrouver vite une fiche absente des
  // Galaxies) : titre ou auteur, les titres qui correspondent en tête.
  const cherche = aPlat(q.trim());
  const parTitre = cherche ? liste.filter((l) => aPlat(l.title ?? "").includes(cherche)) : liste;
  const parAuteur = cherche
    ? liste.filter((l) => !parTitre.includes(l) && aPlat(l.auteur ?? "").includes(cherche))
    : [];
  const lignes = [...parTitre, ...parAuteur];
  const selectionnes = tous.filter(estSelectionne).length;
  const resumes = await lireResumes(lignes.map((l) => l.id));

  return (
    <PageShell
      nav="admin"
      avantTitre={<NavAdmin />}
      title={seulementSelectionnes ? "Sélectionnés sans image" : "Projets sans image"}
      theme="clair"
    >
      <p className={formStyles.hint}>
        {seulementSelectionnes
          ? `${lignes.length} projets sélectionnés sans image.`
          : `${lignes.length} projets sans image, dont ${selectionnes} sélectionnés.`}{" "}
        Sans image, un projet
        n&apos;apparaît ni dans les Galaxies ni dans la recherche. Dès que l&apos;image est posée, le
        projet quitte cette liste.
      </p>
      <form className={formStyles.field} style={{ margin: "12px 0 20px" }}>
        <input name="q" defaultValue={q} placeholder="Titre ou auteur" style={{ maxWidth: 360 }} />
      </form>
      {lignes.length === 0 ? (
        <p className={formStyles.hint}>{cherche ? `Aucun projet trouvé pour « ${q} ».` : "Tous les projets ont une image."}</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Projet</th>
              <th>Auteur</th>
              <th>Format</th>
              <th>Sélection</th>
              <th>StoryPitch</th>
              <th>Créé le</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.id}>
                <td>
                  <Link href={`/projet/${l.id}`}>{l.title}</Link>
                  {resumes.get(l.id) && (
                    <>
                      <br />
                      <span className={formStyles.hint}>{resumes.get(l.id)}</span>
                    </>
                  )}
                </td>
                <td>
                  <Link href={`/membres/${l.owner_id}`}>{l.auteur ?? "—"}</Link>
                  {l.email && !estAdresseFictive(l.email) && (
                    <>
                      <br />
                      <em className={formStyles.hint}>{l.email}</em>
                    </>
                  )}
                </td>
                <td>{l.format ? (FORMATS[l.format] ?? l.format) : ""}</td>
                <td>{l.selections ?? ""}</td>
                <td>{l.a_videopitch ? "Oui" : ""}</td>
                <td>
                  {new Date(l.created_at).toLocaleDateString("fr-FR", {
                    dateStyle: "medium",
                    timeZone: "Europe/Paris",
                  })}
                </td>
                <td>
                  <Link href={`/projet/${l.id}/documents`}>Poser l&apos;image</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </PageShell>
  );
}
