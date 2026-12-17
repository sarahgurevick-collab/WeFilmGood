import { Fragment } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { estAdresseFictive } from "@/lib/sans-adresse";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import LienScenario from "../LienScenario";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";
import { lienPdfAuLieuDe } from "@/lib/coffre";
import { signerImages } from "@/app/projet/[id]/fichiers";
import LogoBanque from "../portraits/LogoBanque";
import PhotosProposees from "./PhotosProposees";
import UneAutrePhoto from "./UneAutrePhoto";
import stylesPhotos from "./photos.module.css";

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
 * Le scénario PDF de chaque projet (05/12, Sarah : « le bouton vert qui me
 * permet de voir s'il y a un document PDF attaché ») : un lien signé d'une
 * heure, comme dans la recherche admin et l'écran des membres.
 */
async function lireScenarios(ids: string[]): Promise<Map<string, { url: string; nom: string | null }[]>> {
  const admin = createAdminClient() ?? (await createClient());
  const liens = new Map<string, { url: string; nom: string | null }[]>();
  const paquets: string[][] = [];
  for (let i = 0; i < ids.length; i += 200) paquets.push(ids.slice(i, i + 200));
  await Promise.all(
    paquets.map(async (paquet) => {
      const { data: pdfs } = await admin
        .from("project_files")
        .select("project_id, storage_path, kind, original_name")
        .in("kind", ["scenario", "document"])
        .in("project_id", paquet)
        .order("uploaded_at", { ascending: true });
      // Tous les documents du projet, un bouton chacun : le scénario d'abord,
      // puis les dossiers joints (06/12, Sarah : « Quand il y a 2 documents
      // en archive, afficher les 2 »).
      const fichiers = [...(pdfs ?? [])].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "scenario" ? -1 : 1));
      if (!fichiers.length) return;
      const { data: signes } = await admin.storage
        .from("scenarios")
        .createSignedUrls(fichiers.map((f) => f.storage_path as string), 60 * 60);
      const parChemin = new Map((signes ?? []).map((x) => [x.path, x.signedUrl]));
      for (const f of fichiers) {
        const url = lienPdfAuLieuDe(parChemin.get(f.storage_path as string), f.storage_path as string);
        if (!url) continue;
        const projet = f.project_id as string;
        liens.set(projet, [...(liens.get(projet) ?? []), { url, nom: (f.original_name as string | null) ?? null }]);
      }
    }),
  );
  return liens;
}

type Proposition = { mots: string; recherche: string; photos: { id: number; url: string }[] };

/**
 * Les photos proposées (15/12, Sarah : « Comme tu as fait avec les
 * portraits pour les personnages ») : mots-clés tirés du projet et jusqu'à
 * trois photos à cliquer, rangées dans images_projets_proposees (0480).
 */
async function lirePropositions(ids: string[]): Promise<Map<string, Proposition>> {
  const propositions = new Map<string, Proposition>();
  const admin = createAdminClient();
  if (!admin) return propositions;
  const { data } = await admin
    .from("images_projets_proposees")
    .select("project_id, mots, recherche, photos")
    .returns<
      { project_id: string; mots: string; recherche: string; photos: { chemin: string; source_id: number }[] }[]
    >();
  const attendus = new Set(ids);
  const utiles = (data ?? []).filter((d) => attendus.has(d.project_id));
  const adresses = await signerImages(admin, utiles.flatMap((d) => d.photos.map((p) => p.chemin)));
  for (const d of utiles) {
    const photos = d.photos.flatMap((p) => {
      const url = adresses.get(p.chemin);
      return url ? [{ id: p.source_id, url }] : [];
    });
    propositions.set(d.project_id, { mots: d.mots, recherche: d.recherche, photos });
  }
  return propositions;
}

/**
 * La liste, entière (« Projets sans image ») ou réduite aux projets
 * sélectionnés ou à bandeau (« Sélectionnés sans image », 27/11, Sarah :
 * « je préfère travailler avec un onglet en admin » plutôt qu'un export).
 */
export default async function ListeSansImage({ seulementSelectionnes = false }: { seulementSelectionnes?: boolean }) {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");

  const tous = await toutLire(supabase);
  const estSelectionne = (l: Ligne) => Boolean(l.selections || l.bandeau);
  const lignes = seulementSelectionnes ? tous.filter(estSelectionne) : tous;
  const selectionnes = tous.filter(estSelectionne).length;
  const [resumes, scenarios, propositions] = await Promise.all([
    lireResumes(lignes.map((l) => l.id)),
    lireScenarios(lignes.map((l) => l.id)),
    lirePropositions(lignes.map((l) => l.id)),
  ]);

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
      {lignes.length === 0 ? (
        <p className={formStyles.hint}>Tous les projets ont une image.</p>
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
            {lignes.map((l) => {
              const proposition = propositions.get(l.id);
              return (
                <Fragment key={l.id}>
                  <tr className={proposition ? stylesPhotos.avecPhotos : undefined}>
                    <td>
                      <Link href={`/projet/${l.id}`}>{l.title}</Link>
                      {(scenarios.get(l.id) ?? []).map((f) => (
                        <LienScenario key={f.url} href={f.url} petit titre={f.nom} />
                      ))}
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
                      {/* Sans photos proposées, la case « Une autre photo » est ici ; sinon elle est avec elles. */}
                      {!proposition && <UneAutrePhoto projectId={l.id} titre={l.title} />}
                    </td>
                  </tr>
                  {proposition && (
                    <tr className={stylesPhotos.ligne}>
                      <td colSpan={7}>
                        <div className={stylesPhotos.mots}>
                          <LogoBanque
                            nom="pexels"
                            titre="Chercher sur Pexels"
                            href={`https://www.pexels.com/fr-fr/chercher/${encodeURIComponent(proposition.recherche)}/`}
                          />
                          <span className={formStyles.hint}>{proposition.mots}</span>
                        </div>
                        <PhotosProposees projectId={l.id} titre={l.title} photos={proposition.photos} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}
    </PageShell>
  );
}
