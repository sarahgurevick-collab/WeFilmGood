import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import Bandeau from "@/components/Bandeau";
import profilStyles from "@/app/profil/profil.module.css";
import { createClient } from "@/lib/supabase/server";
import { tauxDeRemplissage } from "@/lib/remplissage";
import { signerImages } from "@/app/projet/[id]/fichiers";
import { BLOCS, etatDesBlocs, hrefBloc } from "@/app/projet/blocs";
import styles from "./page.module.css";
import SelecteurProjet from "./SelecteurProjet";
import Explication from "@/components/Explication";
import { chargerFiches } from "@/app/projet/[id]/fiches-donnees";
import type { Etat } from "@/components/EtatDeLecture";
import formStyles from "@/components/form.module.css";

const STATUT_LISIBLE: Record<string, string> = {
  brouillon: "Brouillon",
  depose: "Déposé",
  en_lecture: "En lecture",
  labellise: "Labellisé",
  lecture_terminee_non_labellise: "Lu",
};

// L'état de la lecture, à côté du sélecteur, tant que l'analyse n'est pas
// rendue : les mêmes mots que la zone « Analyse du projet » de la fiche.
const ETAT_LECTURE_LISIBLE: Record<string, string> = {
  attribution: "Projet reçu",
  premiere_lecture: "Lecture en cours",
  relecture: "Relecture et validation",
};

const FORMATS: Record<string, string> = {
  long_metrage: "Long métrage",
  court_metrage: "Court métrage",
  serie: "Série",
  immersif_360_vr: "360/VR",
};

type Projet = {
  id: string;
  title: string;
  tagline: string | null;
  logline: string | null;
  format: string | null;
  genre_slug: string | null;
  status: string;
  bandeau: string | null;
  created_at: string;
  genre: { label_fr: string } | null;
  files: { kind: string; storage_path: string }[];
};

/**
 * Mes projets, présentés comme Mon profil (28/09/2026, demande de Sarah) :
 * pour chaque fiche, à gauche ce que voit un talent connecté (l'affiche),
 * à droite « Fiche complétée » avec sa jauge et les trois blocs à remplir.
 * Une nouvelle version du scénario se dépose depuis le bloc Documents ;
 * un autre projet se crée depuis la dernière ligne du sélecteur.
 */
export default async function MesProjetsPage({
  searchParams,
}: {
  searchParams: Promise<{ projet?: string }>;
}) {
  const { projet: projetChoisi } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/mes-projets");

  const { data } = await supabase
    .from("projects")
    .select(
      "id, title, tagline, logline, format, genre_slug, status, bandeau, created_at, genre:genres(label_fr), files:project_files(kind, storage_path)",
    )
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .returns<Projet[]>();
  const tous = data ?? [];
  if (tous.length === 0) redirect("/projet");
  // Plusieurs projets : un sélecteur, et un seul projet affiché à la fois
  // (le plus récent par défaut).
  // Sans projet choisi, celui dont l'analyse attend d'être lue passe devant
  // (04/12, Sarah) : l'auteur qui suit la pastille de la barre tombe sur le
  // bon projet, avec son bouton « Lire l'analyse ».
  const { data: aLire } = projetChoisi ? { data: null } : await supabase.rpc("mes_analyses_a_lire");
  const enAttente = ((aLire ?? []) as { project_id: string }[])[0]?.project_id;
  const courant =
    tous.find((p) => p.id === projetChoisi) ?? tous.find((p) => p.id === enAttente) ?? tous[0];
  const projets = [courant];

  const urls = await signerImages(
    supabase,
    projets.map((p) => p.files.find((f) => f.kind === "vignette")?.storage_path),
  );

  // L'analyse du projet courant (10/11, Sarah : « y a-t-il un moyen de
  // mettre le bouton de la fiche de lecture ici ? ») : « Lire l'analyse »
  // à côté du sélecteur dès qu'elle est là, sinon l'état de la lecture.
  const [analyses, { data: etatBrut }, { data: aNoterBrut }, { data: dateArchive }] = await Promise.all([
    chargerFiches(supabase, courant.id),
    supabase.rpc("etat_de_lecture", { p_project_id: courant.id }),
    supabase.rpc("fiches_a_noter"),
    // La date de la lecture faite autrefois par la Maison (30/11, Sarah :
    // « Projet lu et analysé en … », sans le mot « archive » : le projet
    // n'est pas déclassé, il peut toujours être tourné). Migration 0353.
    supabase.rpc("date_lecture_archive", { p_project_id: courant.id }),
  ]);
  const luEn =
    typeof dateArchive === "string"
      ? new Date(dateArchive).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "Europe/Paris" })
      : null;
  // Le rappel de notation (24/11, Sarah) : la grosse bande rouge du haut de
  // page est retirée ; un petit rappel à côté du bouton suffit, la note
  // étant recommandée mais pas obligatoire. Il n'apparaît qu'une fois
  // l'analyse ouverte par l'auteur (migration 0327).
  // Toutes les analyses se notent ; le rappel ne vaut que pour celles de
  // WFG 2, jamais pour une ancienne fiche de WFG 1 (migration 0328).
  const aNoter = ((aNoterBrut ?? []) as { project_id: string }[]).some((f) => f.project_id === courant.id);
  const etatLecture = ((etatBrut ?? []) as { etat: Etat }[])[0]?.etat ?? null;

  // L'état de chaque fiche : ses trois blocs, et le remplissage global.
  const etats = await Promise.all(
    projets.map(async (p) => {
      const [blocs, { count: personnages }] = await Promise.all([
        etatDesBlocs(supabase, p.id),
        supabase.from("characters").select("id", { count: "exact", head: true }).eq("project_id", p.id),
      ]);
      const taux = tauxDeRemplissage({
        titre: p.title,
        tagline: p.tagline,
        logline: p.logline,
        genre: p.genre_slug,
        format: p.format,
        aUneVignette: p.files.some((f) => f.kind === "vignette"),
        aUnScenario: p.files.some((f) => f.kind === "scenario"),
        nombrePersonnages: personnages ?? 0,
      });
      return { blocs, taux };
    }),
  );

  return (
    <PageShell nav="deposer" connecte>
      {/* Le sélecteur, toujours là même avec un seul projet : la création
          d'une fiche est sa dernière ligne, plus un bouton à part (01/10).
          Il est sur la ligne du titre, avant les explications (04/12,
          Sarah : « pas assez visible », « à côté du titre »). */}
      <div className={styles.entete}>
        <h1 className={profilStyles.titre}>Mes projets</h1>
        <SelecteurProjet projets={tous.map((p) => ({ id: p.id, titre: p.title }))} courant={courant.id} />
        {analyses.length > 0 ? (
          <Link href={`/projet/${courant.id}/fiches`} prefetch={false} className={formStyles.submit} style={{ display: "inline-block" }}>
            {analyses.length > 1 ? `Lire les analyses (${analyses.length})` : "Lire l'analyse"}
          </Link>
        ) : null}
        {analyses.length > 0 && aNoter ? (
          <Link href={`/projet/${courant.id}/fiches`} prefetch={false} className={styles.rappelNote}>
            Notez cette analyse
          </Link>
        ) : analyses.length > 0 ? null : etatLecture && ETAT_LECTURE_LISIBLE[etatLecture] ? (
          <span className={styles.etatLecture}>{ETAT_LECTURE_LISIBLE[etatLecture]}</span>
        ) : null}
      </div>

      {/* Les deux explications grises : une fois la fiche affichée complète
          (100 %), elles se rangent derrière le « ? », comme au profil
          (24/11, Sarah). */}
      <Explication repliee={etats[0].taux === 100} style={{ marginTop: 12 }}>
      <p className={profilStyles.chapeau}>
        Une nouvelle version de votre scénario se dépose depuis l&apos;étape n°2 « Documents ». Créer
        une nouvelle fiche projet avec le même titre seulement si vous l&apos;adaptez dans un autre
        format. Sinon, il faut rester sur la même fiche projet.
      </p>

      <p className={profilStyles.chapeau}>
        Créez des fiches projets pour l&apos;ensemble de vos projets en cours d&apos;écriture (même à
        un stade peu développé). En partageant la diversité de vos projets et de vos univers, vous
        multipliez les opportunités de correspondre avec le bon partenaire créatif.
      </p>
      </Explication>

      {projets.map((p, i) => {
        const image = urls.get(p.files.find((f) => f.kind === "vignette")?.storage_path ?? "");
        const { blocs, taux } = etats[i];
        return (
          <div key={p.id} className={`${profilStyles.scene} ${styles.projet}`}>
            {/* L'affiche : la fiche telle que la voient les talents. */}
            <section className={profilStyles.affiche} aria-label={`Fiche de ${p.title}`}>
              <p className={profilStyles.afficheSurtitre}>Ce que voit un talent connecté</p>
              <div className={styles.vignette} aria-hidden="true">
                <Bandeau valeur={p.bandeau} />
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt="" />
                ) : (
                  <Link href={hrefBloc(p.id, "documents")} className={profilStyles.manque}>
                    + votre image de présentation
                  </Link>
                )}
              </div>
              <p className={profilStyles.afficheNom}>{p.title}</p>
              <p className={profilStyles.afficheLigne}>
                {[p.genre?.label_fr, p.format ? FORMATS[p.format] : null].filter(Boolean).join(" · ") || (
                  <Link href={hrefBloc(p.id, "fiche")} className={profilStyles.manque}>
                    + genre et format
                  </Link>
                )}
                {/* Plus de « Brouillon » (30/11, Sarah : « Je ne pense pas
                    qu'il faille mettre brouillon ») ; les autres états restent. */}
                {p.status !== "brouillon" && (
                  <>
                    {" · "}
                    {STATUT_LISIBLE[p.status] ?? p.status}
                  </>
                )}
              </p>
              {luEn && <p className={profilStyles.afficheLigne}>Projet lu et analysé en {luEn}</p>}
              {/* Sans photo d'illustration, la fiche n'est pas dans la
                  Galaxie : dit derrière un « ? » (30/11, Sarah, texte exact). */}
              {!image && (
                <Explication repliee style={{ marginTop: 4 }}>
                  <p className={profilStyles.afficheLigne}>
                    La fiche projet est incomplète et ne peut pas être visible dans la Galaxie de projet car il
                    manque la photo d&apos;illustration.
                  </p>
                </Explication>
              )}
              {p.tagline ? (
                <p className={styles.tagline}>{p.tagline}</p>
              ) : (
                <Link href={hrefBloc(p.id, "fiche")} className={`${styles.tagline} ${profilStyles.manque}`}>
                  + votre tagline
                </Link>
              )}
              <Link href={`/projet/${p.id}`} className={profilStyles.afficheLien}>
                Voir ma fiche
              </Link>
            </section>

            {/* Les trois blocs, comme ceux du profil. */}
            <section className={profilStyles.generique} aria-label={`Compléter ${p.title}`}>
              <div className={profilStyles.generiqueEntete}>
                <h2 className={profilStyles.generiqueTitre}>Fiche complétée</h2>
                <strong className={profilStyles.generiqueCompte}>{taux} %</strong>
              </div>
              <div className={profilStyles.jauge} aria-hidden="true">
                <span style={{ width: `${taux}%` }} />
              </div>
              {BLOCS.map((b) => {
                const estFait = blocs.fait[b.cle];
                const pourcentDuBloc = blocs.pourcent[b.cle];
                const incomplet = pourcentDuBloc < 100;
                return (
                  <Link
                    key={b.cle}
                    href={hrefBloc(p.id, b.cle)}
                    className={incomplet ? profilStyles.etapeIncomplete : profilStyles.etapeComplete}
                    title={incomplet ? "Cliquez pour compléter ce bloc" : "Cliquez pour modifier ce bloc"}
                  >
                    <span className={estFait ? profilStyles.etapeFaite : profilStyles.etapeNumero}>
                      {estFait ? "✓" : b.numero}
                    </span>
                    <span className={profilStyles.etapeTexte}>
                      <strong>{b.titre}</strong>
                      <span>{incomplet ? b.duree : "Complet · modifier"}</span>
                    </span>
                    {incomplet && <span className={profilStyles.etapePourcent}>{pourcentDuBloc} %</span>}
                  </Link>
                );
              })}
            </section>
          </div>
        );
      })}

    </PageShell>
  );
}
