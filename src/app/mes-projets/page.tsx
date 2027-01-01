import Link from "next/link";
import BoutonInverse from "@/components/BoutonInverse";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import Bandeau from "@/components/Bandeau";
import profilStyles from "@/app/profil/profil.module.css";
import { createClient } from "@/lib/supabase/server";
import { tauxDeRemplissage } from "@/lib/remplissage";
import { signerImages } from "@/app/projet/[id]/fichiers";
import { etatDesBlocs } from "@/app/projet/blocs";
import styles from "./page.module.css";
import SelecteurProjet from "./SelecteurProjet";
import FicheEnLigne from "./FicheEnLigne";
import MotsClesEnLigne from "./MotsClesEnLigne";
import DecorsLieux from "./DecorsLieux";
import SuggestionsDecors from "./SuggestionsDecors";
import { propositionsDuProjet } from "@/lib/lieux";
import ScenarioEnLigne from "./ScenarioEnLigne";
import FilmsProchesEnLigne from "./FilmsProchesEnLigne";
import StoryPitchEnLigne from "./StoryPitchEnLigne";
import EquipeEnLigne, { nombreTalents } from "./EquipeEnLigne";
import ListePersonnages from "@/app/projet/[id]/personnages/ListePersonnages";
import RetirerPhoto from "./RetirerPhoto";
import ZoneMoodboard from "@/app/projet/[id]/documents/ZoneMoodboard";
import { chargerMatch } from "@/app/projet/match";
import deposerStyles from "@/app/projet/blocs.module.css";
import Explication from "@/components/Explication";
import { chargerFiches } from "@/app/projet/[id]/fiches-donnees";
import type { Etat } from "@/components/EtatDeLecture";
import formStyles from "@/components/form.module.css";
import LibelleSelection from "@/app/projet/LibelleSelection";
import { textesDuProjet } from "@/lib/textes-projet";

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

type Projet = {
  id: string;
  title: string;
  tagline: string | null;
  logline: string | null;
  format: string | null;
  genre_slug: string | null;
  synopsis: string | null;
  postures: string[] | null;
  decors_recherche: string[] | null;
  techniques: string[] | null;
  budget_range: string | null;
  progress_stage: string | null;
  target_audience: string | null;
  has_awards: boolean;
  awards_detail: string | null;
  status: string;
  bandeau: string | null;
  created_at: string;
  genre: { label_fr: string } | null;
  files: { id: string; kind: string; storage_path: string }[];
};

/**
 * Mes projets (04/12/2026, Sarah) : la fiche se remplit sur place. En haut
 * le chapeau — ce que voit un talent connecté —, où l'auteur écrit
 * directement ; en dessous, les lignes du reste de la fiche (FicheEnLigne).
 * Les trois blocs et leur jauge ne sont plus sur cette page.
 * Une nouvelle version du scénario se dépose depuis le bloc Documents ;
 * un autre projet se crée depuis la dernière ligne du sélecteur.
 */
export default async function MesProjetsPage({
  searchParams,
}: {
  searchParams: Promise<{ projet?: string; ligne?: string; erreur?: string; enregistre?: string }>;
}) {
  const { projet: projetChoisi, ligne, erreur, enregistre } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/mes-projets");

  // L'administration ouvre ici la fiche d'un membre (04/12, Sarah : remplir
  // la fiche d'un auteur qui « n'y comprenait rien », sans prendre sa place).
  // Le projet demandé n'est pas le sien : la page se charge pour son auteur.
  // Les enregistrements passent déjà par chargerProjetAModifier, ouvert à
  // l'auteur et à l'administration.
  let auteur = user.id;
  if (projetChoisi) {
    const { data: demande } = await supabase
      .from("projects")
      .select("owner_id")
      .eq("id", projetChoisi)
      .maybeSingle<{ owner_id: string }>();
    if (demande && demande.owner_id !== user.id) {
      const { data: estAdmin } = await supabase.rpc("is_admin");
      if (estAdmin === true) auteur = demande.owner_id;
    }
  }

  const { data } = await supabase
    .from("projects")
    .select(
      "id, title, tagline, format, genre_slug, postures, techniques, decors_recherche, budget_range, target_audience, progress_stage, has_awards, awards_detail, status, bandeau, created_at, genre:genres(label_fr), files:project_files(id, kind, storage_path)",
    )
    .eq("owner_id", auteur)
    .order("created_at", { ascending: false })
    .returns<Projet[]>();
  const tous = data ?? [];
  // La logline et le synopsis ne se lisent plus en direct dans la table (0532).
  await Promise.all(tous.map(async (t) => Object.assign(t, await textesDuProjet(supabase, t.id))));
  if (tous.length === 0) redirect("/projet");
  // Plusieurs projets : un sélecteur, et un seul projet affiché à la fois
  // (le plus récent par défaut).
  // Sans projet choisi, celui dont l'analyse attend d'être lue passe devant
  // (04/12, Sarah) : l'auteur qui suit la pastille de la barre tombe sur le
  // bon projet, avec son bouton « Lire l'analyse ».
  const { data: aLire } = projetChoisi ? { data: null } : await supabase.rpc("mes_analyses_a_lire");
  const enAttente = ((aLire ?? []) as { project_id: string }[])[0]?.project_id;
  // Sinon, la plus récente dont les mots-clés ne sont pas complets (05/12) :
  // le point rouge de la barre peut venir d'une ancienne fiche de WFG 1, et
  // c'est sa ligne « Mots-clés » qui scintille.
  const { data: motsDeTous } =
    projetChoisi || enAttente || tous.length < 2
      ? { data: null }
      : await supabase
          .from("project_keywords")
          .select("project_id, theme_auteur")
          .in("project_id", tous.map((p) => p.id))
          .eq("source", "demande_auteur")
          .returns<{ project_id: string; theme_auteur: string | null }[]>();
  const motsIncomplets = motsDeTous
    ? tous.find(
        (p) =>
          !(
            ["styles", "sujets", "univers"].every(
              (t) => motsDeTous.filter((m) => m.project_id === p.id && (m.theme_auteur ?? "sujets") === t).length >= 3,
            ) &&
            (p.postures ?? []).length > 0 &&
            (p.techniques ?? []).length > 0
          ),
      )
    : undefined;
  const courant =
    tous.find((p) => p.id === projetChoisi) ?? tous.find((p) => p.id === enAttente) ?? motsIncomplets ?? tous[0];
  const projets = [courant];

  const urls = await signerImages(
    supabase,
    projets.flatMap((p) => [
      p.files.find((f) => f.kind === "vignette")?.storage_path,
      // L'image complète, pour le cadrage par glissement dans le chapeau.
      p.files.findLast((f) => f.kind === "vignette_origine")?.storage_path,
    ]),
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
      const [blocs, { count: personnages }, { data: scenarioParti }] = await Promise.all([
        etatDesBlocs(supabase, p.id),
        supabase.from("characters").select("id", { count: "exact", head: true }).eq("project_id", p.id),
        // Le scénario parti en lecture n'est plus montré à son auteur (23/11) :
        // il compte quand même dans la jauge et pour la coche de sa ligne (04/12).
        supabase.rpc("scenario_deja_parti_en_lecture", { p_project_id: p.id }),
      ]);
      const aScenario = p.files.some((f) => f.kind === "scenario") || scenarioParti === true;
      const taux = tauxDeRemplissage({
        titre: p.title,
        tagline: p.tagline,
        logline: p.logline,
        genre: p.genre_slug,
        format: p.format,
        aUneVignette: p.files.some((f) => f.kind === "vignette"),
        aUnScenario: aScenario,
        nombrePersonnages: personnages ?? 0,
      });
      return { blocs, taux, aScenario };
    }),
  );

  // La fiche se remplit sur place (04/12) : ce qu'il faut au chapeau et aux lignes.
  const [{ data: genres }, { data: sousGenres }, { data: sesSousGenres }, { data: selections }, { count: motsCles }] =
    await Promise.all([
      supabase.from("genres").select("slug, label_fr").order("position"),
      supabase.from("sous_genres").select("slug, label_fr, familles").order("position"),
      supabase.from("project_sous_genres").select("sous_genre_slug").eq("project_id", courant.id).order("position"),
      supabase.from("project_selections").select("libelle").eq("project_id", courant.id).order("libelle"),
      supabase
        .from("project_keywords")
        .select("project_id", { count: "exact", head: true })
        .eq("project_id", courant.id)
        .eq("source", "demande_auteur"),
    ]);
  // Les mots-clés de l'auteur, leurs nuages et le match : l'outil du formulaire, dans sa ligne.
  const [{ data: tousSesMots }, { data: sesDecors }, { data: nuages }, match, { data: sesDemandes }] = await Promise.all([
    supabase
      .from("project_keywords")
      .select("theme_auteur, keyword:keywords(label_fr, label_en)")
      .eq("project_id", courant.id)
      .eq("source", "demande_auteur")
      .returns<{ theme_auteur: string | null; keyword: { label_fr: string; label_en: string | null } | null }[]>(),
    // La rubrique « Décors & lieux » (01/01/2027) : ses mots, sortis des mots-clés.
    supabase
      .from("project_keywords")
      .select("keyword:keywords(label_fr, label_en)")
      .eq("project_id", courant.id)
      .eq("decor", true)
      .returns<{ keyword: { label_fr: string; label_en: string | null } | null }[]>(),
    supabase.rpc("nuages_mots_cles_fiche"),
    chargerMatch(supabase, courant.id),
    // Les mots demandés, en attente de l'admin (05/12) : dans la barre, d'une autre couleur.
    supabase
      .from("mots_cles_demandes")
      .select("label, theme")
      .eq("project_id", courant.id)
      .order("demande_le")
      .returns<{ label: string; theme: string | null }[]>(),
  ]);
  // Les décors et lieux ne sont plus des mots-clés (01/01/2027) : l'outil des mots-clés ne les reçoit pas.
  const sesMots = (tousSesMots ?? []).filter((m) => m.theme_auteur !== "lieux");
  const suggestionsDecors = await propositionsDuProjet(supabase, courant.id, ["propose", "valide", "refuse"]);
  const decorsCourant = (sesDecors ?? []).flatMap((d) =>
    d.keyword ? [{ mot: d.keyword.label_fr, motEn: d.keyword.label_en }] : [],
  );
  // Les photos du Moodboard, dans leur ligne.
  const photos = courant.files.filter((f) => f.kind === "moodboard");
  const urlsPhotos = await signerImages(supabase, photos.map((f) => f.storage_path));
  const { count: personnagesCourant } = await supabase
    .from("characters")
    .select("id", { count: "exact", head: true })
    .eq("project_id", courant.id);
  // L'envoi à la lecture, dit sur la ligne « Scénario » fermée (11/12, Sarah) :
  // le scénario est-il parti, et quand la dernière lecture a-t-elle été payée.
  const [{ data: scenarioPartiCourant }, { data: demandesCourant }, { data: depotWfg1 }] = await Promise.all([
    supabase.rpc("scenario_deja_parti_en_lecture", { p_project_id: courant.id }),
    supabase
      .from("lecture_demandes")
      .select("paid_at")
      .eq("project_id", courant.id)
      .eq("status", "payee")
      .order("paid_at", { ascending: false })
      .limit(1)
      .returns<{ paid_at: string | null }[]>(),
    // La date de dépôt sur WFG 1 (0406) : la base ne la donne qu'à l'auteur et à l'administration.
    supabase.from("projets_depot_wfg1").select("depose_le").eq("project_id", courant.id).maybeSingle<{ depose_le: string }>(),
  ]);
  // Une fiche reprise de WFG 1 et partie en lecture là-bas : sa date de dépôt d'alors (0404).
  const envoyeLe =
    (demandesCourant ?? [])[0]?.paid_at ?? (scenarioPartiCourant === true ? (depotWfg1?.depose_le ?? null) : null) ?? null;
  const scenarioEnvoye = scenarioPartiCourant === true || !!envoyeLe;
  // Les films proches cités et le StoryPitch en ligne : pour la coche de leur ligne.
  const [{ count: filmsCites }, { data: storyPitchEnLigne }] = await Promise.all([
    supabase.from("projet_films_proches").select("id", { count: "exact", head: true }).eq("project_id", courant.id),
    supabase
      .from("project_videopitchs")
      .select("videopitch_fr, videopitch_en")
      .eq("project_id", courant.id)
      .maybeSingle<{ videopitch_fr: string | null; videopitch_en: string | null }>(),
  ]);

  const talentsCourant = await nombreTalents(courant.id);

  return (
    // Essai du 04/12 (Sarah : « en blanc on le voit mieux, on ne lit pas du tout
    // les lignes grises ») : la page où l'on écrit sa fiche passe sur fond
    // blanc. Retour : étiquette mes-projets-avant-fond-blanc.
    <PageShell nav="deposer" connecte theme="clair" barreSombre>
      {/* Le sélecteur, toujours là même avec un seul projet : la création
          d'une fiche est sa dernière ligne, plus un bouton à part (01/10).
          Il est sur la ligne du titre, avant les explications (04/12,
          Sarah : « pas assez visible », « à côté du titre »). */}
      <div className={styles.entete}>
        <h1 className={profilStyles.titre}>Mes projets</h1>
        <SelecteurProjet projets={tous.map((p) => ({ id: p.id, titre: p.title }))} courant={courant.id} />
        {analyses.length > 0 ? (
          // Rouge à étoiles ; un projet labellisé a la nébuleuse, étoiles et
          // paillettes (05/12, Sarah).
          <BoutonInverse href={`/projet/${courant.id}/fiches`} prefetch={false} rouge={courant.status !== "labellise"} rond>
            {analyses.length > 1 ? `Lire les analyses (${analyses.length})` : "Lire l'analyse"}
          </BoutonInverse>
        ) : null}
        {analyses.length > 0 && aNoter ? (
          <Link href={`/projet/${courant.id}/fiches`} prefetch={false} className={styles.rappelNote}>
            Note cette analyse
          </Link>
        ) : analyses.length > 0 ? null : etatLecture && ETAT_LECTURE_LISIBLE[etatLecture] ? (
          <span className={styles.etatLecture}>{ETAT_LECTURE_LISIBLE[etatLecture]}</span>
        ) : null}
      </div>

      {/* Le remplissage de la fiche, sous le titre (04/12, Sarah) : il n'est
          pas dans le chapeau, qui montre ce que voit un talent connecté — et
          un talent ne voit pas cette jauge. */}
      <div className={styles.remplissage}>
        <p>
          Fiche complétée <strong>{etats[0].taux} %</strong>
        </p>
        <div className={profilStyles.jauge} aria-hidden="true">
          <span style={{ width: `${etats[0].taux}%` }} />
        </div>
      </div>

      {projets.map((p) => {
        const image = urls.get(p.files.find((f) => f.kind === "vignette")?.storage_path ?? "") ?? null;
        return (
          <FicheEnLigne
            // Changer de projet repart d'une fiche neuve (les champs gardent ce qu'on y tape).
            key={p.id}
            projet={{
              id: p.id,
              title: p.title,
              tagline: p.tagline,
              logline: p.logline,
              synopsis: p.synopsis,
              format: p.format,
              genre_slug: p.genre_slug,
              postures: p.postures,
              techniques: p.techniques,
              budget_range: p.budget_range,
              progress_stage: p.progress_stage,
              target_audience: p.target_audience,
              has_awards: p.has_awards,
              awards_detail: p.awards_detail,
            }}
            sousGenresChoisis={(sesSousGenres ?? []).map((g) => g.sous_genre_slug as string)}
            genres={(genres ?? []) as { slug: string; label_fr: string }[]}
            selections={(selections ?? []).map((sel) => sel.libelle as string)}
            image={image}
            imageComplete={urls.get(p.files.findLast((f) => f.kind === "vignette_origine")?.storage_path ?? "") ?? null}
            bandeau={<Bandeau valeur={p.bandeau} />}
            etat={{
              motsCles: motsCles ?? 0,
              // La coche de la ligne : trois mots dans chacun des trois thèmes, fiction ou
              // documentaire, et au moins une technique (un ancien mot sans thème compte dans les sujets).
              motsClesComplets:
                ["styles", "sujets", "univers"].every(
                  (t) => (sesMots ?? []).filter((m) => (m.theme_auteur ?? "sujets") === t).length >= 3,
                ) &&
                (p.postures ?? []).length > 0 &&
                (p.techniques ?? []).length > 0,
              scenario: etats[0].aScenario,
              scenarioEnvoye,
              scenarioAEnvoyer: !scenarioEnvoye && courant.files.some((f) => f.kind === "scenario"),
              scenarioEnvoyeLe: envoyeLe
                ? new Date(envoyeLe).toLocaleDateString("fr-FR", {
                    timeZone: "Europe/Paris",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : null,
              moodboard: p.files.filter((f) => f.kind === "moodboard").length,
              decors: decorsCourant.length,
              personnages: personnagesCourant ?? 0,
              films: filmsCites ?? 0,
              storyPitch: !!(storyPitchEnLigne?.videopitch_fr || storyPitchEnLigne?.videopitch_en),
              equipe: talentsCourant,
            }}
            motsCles={
              <MotsClesEnLigne
                projectId={p.id}
                initiaux={[
                  ...(sesMots ?? []).flatMap((m) =>
                    m.keyword ? [{ mot: m.keyword.label_fr, theme: m.theme_auteur, motEn: m.keyword.label_en }] : [],
                  ),
                  ...(sesDemandes ?? []).map((d) => ({ mot: d.label, theme: d.theme, enAttente: true })),
                ]}
                nuages={nuages ?? {}}
                match={match}
                posture={(p.postures ?? [])[0] ?? ""}
                techniques={p.techniques ?? []}
              />
            }
            decors={
              <>
                <DecorsLieux projectId={p.id} initiaux={decorsCourant} recherche={p.decors_recherche ?? []} />
                <SuggestionsDecors
                  key={p.id}
                  projectId={p.id}
                  initiales={suggestionsDecors}
                />
              </>
            }
            moodboard={
              <>
                {/* Texte de Sarah du 20/12 (remplace les trois phrases des 22-23/11). */}
                <p className={formStyles.hint}>
                  <strong>Une photo par image :</strong> références de films qui t&apos;ont inspiré, images
                  d&apos;ambiance (lumières, lieux, visages) qui donnent le ton de ton film.
                </p>
                <p className={formStyles.hint}>
                  Nous préférons de vraies photos (pas d&apos;IA) : des décors trouvés sur internet ou des
                  images de films qui t&apos;ont inspiré.
                </p>
                <p className={formStyles.hint}>
                  Le Moodboard et les films référence sont consultés par les lecteurs au moment de
                  l&apos;analyse du projet.
                </p>
                {photos.length > 0 && (
                  <ul className={deposerStyles.grilleImages}>
                    {photos.map((m) => (
                      <li key={m.id}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {urlsPhotos.get(m.storage_path) && <img src={urlsPhotos.get(m.storage_path)} alt="" />}
                        <RetirerPhoto projectId={p.id} fileId={m.id} />
                      </li>
                    ))}
                  </ul>
                )}
                <div className={formStyles.field}>
                  <span>{photos.length ? "Ajouter des photos" : "Choisir des photos"}</span>
                  <ZoneMoodboard projectId={p.id} />
                  <span className={formStyles.hint}>Tu peux en glisser ou en choisir plusieurs à la fois.</span>
                </div>
              </>
            }
            ligneOuverte={ligne && ["scenario", "personnages", "storypitch", "equipe"].includes(ligne) ? ligne : null}
            films={<FilmsProchesEnLigne projectId={p.id} />}
            storyPitch={<StoryPitchEnLigne projectId={p.id} />}
            equipe={<EquipeEnLigne projectId={p.id} />}
            scenario={
              <ScenarioEnLigne
                projectId={p.id}
                erreur={ligne === "scenario" ? erreur : undefined}
                enregistre={ligne === "scenario" && enregistre === "1"}
              />
            }
            personnages={
              <ListePersonnages
                projectId={p.id}
                erreur={ligne === "personnages" ? erreur : undefined}
                enregistre={ligne === "personnages" ? enregistre : undefined}
                retour
              />
            }
            infos={
              <>
                {/* Plus de « Brouillon » (30/11, Sarah : « Je ne pense pas
                    qu'il faille mettre brouillon ») ; les autres états restent. */}
                {/* Un projet sélectionné par la Maison montre sa sélection plutôt que « Déposé »
                    (05/12, Sarah : « pourquoi il y a écrit déposé ? », « ici ce serait la sélection »). */}
                {p.status === "depose" && (selections ?? []).length > 0
                  ? (selections ?? []).map((sel) => (
                      <p key={sel.libelle as string} className={profilStyles.afficheLigne}>
                        <LibelleSelection libelle={sel.libelle as string} />
                      </p>
                    ))
                  : // Plus de « Déposé » ni de « Lu » (05/12, Sarah : « Enlève-le », « idem pour lu,
                    // cela n'a aucun intérêt »).
                    !["brouillon", "depose", "lecture_terminee_non_labellise"].includes(p.status) && (
                      <p className={profilStyles.afficheLigne}>{STATUT_LISIBLE[p.status] ?? p.status}</p>
                    )}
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
              </>
            }
          />
        );
      })}

    </PageShell>
  );
}
