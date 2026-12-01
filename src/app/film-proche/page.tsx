import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import { createClient } from "@/lib/supabase/server";
import { hrefBloc } from "@/app/projet/blocs";
import Cercles, { type FilmProche } from "./Cercles";
import SelecteurProjet from "./SelecteurProjet";
import { TEXTES } from "./textes";
import styles from "./page.module.css";

type Reponse = { adherent: boolean; films: FilmProche[]; mots: number };

/**
 * « Film proche » (Sarah, 01/12/2026) : pour chaque projet de l'auteur, les
 * films et séries déjà sortis les plus proches par les mots-clés, sur deux
 * cercles — 5 très proches, 9 moins proches. La liste se refait dès que
 * l'auteur change ses mots-clés, et chaque dimanche avec les films nouveaux
 * (pastille dans le Menu). Réservé aux adhérents : sans adhésion, la base ne
 * donne que les mots en commun et le serveur floute les affiches.
 * L'administration ouvre la page de n'importe quel projet (?projet=…).
 */
export default async function FilmProchePage({
  searchParams,
}: {
  searchParams: Promise<{ projet?: string }>;
}) {
  const { projet: choisi } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/film-proche");

  const [{ data: miens }, { data: estAdmin }] = await Promise.all([
    supabase
      .from("projects")
      .select("id, title")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .returns<{ id: string; title: string }[]>(),
    supabase.rpc("is_admin"),
  ]);
  const projets = (miens ?? []).map((p) => ({ id: p.id, titre: p.title }));

  let courant = projets.find((p) => p.id === choisi) ?? null;
  if (!courant && estAdmin === true && choisi && /^[0-9a-f-]{36}$/i.test(choisi)) {
    const { data: autre } = await supabase.from("projects").select("id, title").eq("id", choisi).maybeSingle<{ id: string; title: string }>();
    if (autre) courant = { id: autre.id, titre: autre.title };
  }
  courant ??= projets[0] ?? null;
  if (!courant) redirect("/projet");

  const { data } = await supabase.rpc("mes_films_proches", { p_project: courant.id });
  const reponse = (data as Reponse | null) ?? { adherent: false, films: [], mots: 0 };
  // La pastille du Menu s'éteint : l'auteur a vu la page de ce projet.
  await supabase.rpc("films_proches_vus", { p_project: courant.id });

  const autres = projets.some((p) => p.id === courant.id) ? projets : [courant, ...projets];

  return (
    <PageShell title={TEXTES.titre} enTeteAnime connecte>
      <div className={styles.entete}>
        {autres.length > 1 ? (
          <SelecteurProjet projets={autres} courant={courant.id} />
        ) : (
          <p className={styles.projetSeul}>{courant.titre}</p>
        )}
        <Link href={`${hrefBloc(courant.id, "fiche")}#mots-cles-auteur-libelle`} className={styles.lienMots}>
          {TEXTES.choisirMots}
        </Link>
      </div>

      {reponse.films.length === 0 ? (
        <p className={styles.vide}>{TEXTES.aucunFilm}</p>
      ) : (
        <Cercles projetId={courant.id} titreProjet={courant.titre} films={reponse.films} adherent={reponse.adherent} />
      )}
    </PageShell>
  );
}
