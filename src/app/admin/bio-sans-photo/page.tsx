import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import Pagination from "@/components/Pagination";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";
import PoserPhotoProfil from "./PoserPhotoProfil";
import PageImdb from "./PageImdb";
import RienTrouve from "./RienTrouve";

/**
 * Les talents qui ont une bio mais pas de photo de profil (01/12/2026,
 * Sarah : « si tu as trouvé les bios, il doit être possible de trouver une
 * photo de profil. Je m'en occupe »). Elle cherche la photo — un lien ouvre
 * la recherche d'images sur le nom — et la pose ici, sans passer par le
 * profil de chacun. La ligne disparaît au rechargement suivant.
 */

const PAR_PAGE = 30;
/** Une bio de quelques mots (« Scénariste. ») ne compte pas. */
const BIO_MINIMUM = 40;

const CATEGORIES = [
  { cle: "tous", libelle: "Tous" },
  { cle: "producteur", libelle: "Producteurs" },
  { cle: "auteur", libelle: "Auteurs" },
  { cle: "talent", libelle: "Autres talents" },
] as const;

type Ligne = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  category: string | null;
  societe: string | null;
  biofilmo: string | null;
  website: string | null;
};

export default async function BioSansPhotoPage({
  searchParams,
}: {
  searchParams: Promise<{ categorie?: string; page?: string }>;
}) {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) redirect("/");
  const admin = createAdminClient();
  if (!admin) redirect("/");

  const sp = await searchParams;
  const categorie = CATEGORIES.some((c) => c.cle === sp.categorie) ? sp.categorie! : "tous";

  // La base ne rend que 1 000 lignes à la fois : on lit par tranches.
  const tous: Ligne[] = [];
  for (let debut = 0; ; debut += 1000) {
    const { data } = await admin!
      .from("profiles")
      .select("id, first_name, last_name, category, societe, biofilmo, website")
      .is("avatar_url", null)
      .is("anonymized_at", null)
      .not("biofilmo", "is", null)
      .not("category", "is", null)
      // Les CinéFans n'ont pas de biographie (09/12, Sarah) : ils ne sont plus listés ici.
      .neq("category", "cinephile")
      .order("last_name", { ascending: true })
      .order("id", { ascending: true })
      .range(debut, debut + 999);
    const lot = (data ?? []) as Ligne[];
    tous.push(...lot);
    if (lot.length < 1000) break;
  }
  // Déjà cherchés sans rien trouver (10/12, Sarah) : ils ne reviennent pas dans la liste.
  const { data: cherches } = await admin!.from("photos_cherchees_sans_resultat").select("profile_id").limit(20000);
  const dejaCherches = new Set((cherches ?? []).map((c) => c.profile_id as string));
  const avecBio = tous.filter((l) => (l.biofilmo ?? "").trim().length > BIO_MINIMUM && !dejaCherches.has(l.id));
  const compte = (cle: string) => (cle === "tous" ? avecBio.length : avecBio.filter((l) => l.category === cle).length);
  const lignes = categorie === "tous" ? avecBio : avecBio.filter((l) => l.category === categorie);

  const nbPages = Math.max(1, Math.ceil(lignes.length / PAR_PAGE));
  const page = Math.min(nbPages, Math.max(1, Number(sp.page) || 1));
  const visibles = lignes.slice((page - 1) * PAR_PAGE, page * PAR_PAGE);

  // La page IMDb déjà donnée : avec les réseaux pour un auteur, en référence pour les autres.
  const { data: liensImdb } = await admin!
    .from("profile_social_links")
    .select("profile_id, url")
    .eq("network", "imdb")
    .in("profile_id", visibles.map((l) => l.id));
  const imdbAuteurs = new Map((liensImdb ?? []).map((l) => [l.profile_id as string, l.url as string]));
  const imdbDe = (l: Ligne) =>
    l.category === "auteur" ? (imdbAuteurs.get(l.id) ?? "") : /imdb\.com/i.test(l.website ?? "") ? l.website! : "";

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Bio sans photo" theme="clair">
      <p style={{ fontSize: 14, margin: "0 0 16px", maxWidth: 760 }}>
        Ces talents ont une bio mais pas de photo de profil. « Chercher une photo » ouvre la recherche d&apos;images
        sur leur nom ; enregistre l&apos;image sur ton ordinateur, puis « Choisir la photo » la pose sur le profil.
      </p>

      <p style={{ display: "flex", flexWrap: "wrap", gap: 14, fontSize: 14, margin: "0 0 20px" }}>
        {CATEGORIES.map((c) => (
          <Link
            key={c.cle}
            href={c.cle === "tous" ? "/admin/bio-sans-photo" : `/admin/bio-sans-photo?categorie=${c.cle}`}
            style={{
              fontWeight: c.cle === categorie ? 700 : 400,
              textDecoration: c.cle === categorie ? "underline" : "none",
            }}
          >
            {c.libelle} ({compte(c.cle)})
          </Link>
        ))}
      </p>

      <table className={styles.table}>
        <thead>
          <tr>
            <th>Photo</th>
            <th>Talent</th>
            <th>Bio</th>
          </tr>
        </thead>
        <tbody>
          {visibles.map((l) => {
            const nom = [l.first_name, l.last_name].filter(Boolean).join(" ").trim();
            const bio = (l.biofilmo ?? "").replace(/\s+/g, " ").trim();
            const recherche = [nom, l.societe].filter(Boolean).join(" ");
            return (
              <tr key={l.id}>
                <td style={{ width: 210, verticalAlign: "top" }}>
                  <PoserPhotoProfil profileId={l.id} />
                </td>
                <td style={{ width: 220, verticalAlign: "top" }}>
                  <Link
                    href={`/membres/${l.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: 14, textDecoration: "underline" }}
                  >
                    {nom || "Sans nom"}
                  </Link>
                  <div style={{ fontSize: 12, opacity: 0.7 }}>
                    {CATEGORIES.find((c) => c.cle === l.category)?.libelle.replace(/s$/, "") ?? l.category}
                    {l.societe ? ` · ${l.societe}` : ""}
                  </div>
                  {nom && (
                    <a
                      href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(recherche)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: 12, textDecoration: "underline" }}
                    >
                      Chercher une photo
                    </a>
                  )}
                  <PageImdb profileId={l.id} depart={imdbDe(l)} />
                  <RienTrouve profileId={l.id} />
                </td>
                <td style={{ fontSize: 13, verticalAlign: "top" }}>
                  {bio.length > 320 ? `${bio.slice(0, 320)}…` : bio}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <Pagination
        page={page}
        pages={nbPages}
        total={lignes.length}
        parPage={PAR_PAGE}
        base={categorie === "tous" ? "/admin/bio-sans-photo" : `/admin/bio-sans-photo?categorie=${categorie}`}
        libelle="Pages des talents sans photo"
      />
    </PageShell>
  );
}
