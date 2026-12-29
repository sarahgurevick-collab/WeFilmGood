
import Link from "next/link";
import {
  ARCS_VISITEUR,
  CINECRUSH_MESSAGE_ATTENTE,
  CINECRUSH_OUVERT,
  CINECRUSH_VISIBLE,
  PREMIER_MOIS_SLATE,
  PROJET_ESSAI_CINECRUSH,
  IMAGES_STORYPITCH_ESSAI,
} from "@/lib/cinecrush-ouvert";
import Frise, { type EtapeFrise } from "@/components/Frise";
import CaseEmailAvion from "@/components/CaseEmailAvion";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { createClient } from "@/lib/supabase/server";
import Chrono from "./Chrono";
import Recapitulatif from "./Recapitulatif";
import VitrineCinecrush from "./VitrineCinecrush";
import { vitrineDeLaSemaine } from "@/lib/cinecrush-visiteur";
import FicheProjet from "../projet/[id]/FicheProjet";
import Commentaires, { type Avis } from "./Commentaires";
import { avatarsDe } from "../mes-messages/avatars";
import { invitantsDe } from "@/lib/recommandations";
import { choisirCadre } from "./actions";
import { CADRES } from "@/lib/cinecrush-cadres";
import styles from "./cinecrush.module.css";
import semaine from "./semaine.module.css";
import NoteEtoiles from "./NoteEtoiles";
import SemaineCinecrush from "./SemaineCinecrush";
import { photoMiniature } from "@/lib/photo";
import { lecteurBandeAnnonce } from "@/lib/videopitch";
import { prenomAvantNom } from "@/lib/nom-realisateur";
import { QuatreDuMois, type CaseDuMois } from "./QuatreDuMois";
import { moisDe, moisFini, nomDuMois, rangDansLeMois, sansProjet } from "@/lib/cinecrush-mois";
import { clientCartes, clientProfils, createAdminClient } from "@/lib/supabase/admin";



/**
 * CinéCrush (24/10/2026, Sarah) : le coup de pouce de la semaine. En haut,
 * le projet choisi, son StoryPitch (visible de tous les membres, gratuit),
 * le chrono jusqu'à dimanche minuit et les avis des membres. En dessous,
 * la frise des CinéCrush : celui de la semaine d'abord, puis les anciens,
 * de plus en plus anciens vers la droite. Les semaines programmées à
 * l'avance ne se voient que dans l'admin : « cela doit rester une
 * surprise à chaque semaine » (Sarah, 24/10, après un premier essai où
 * les projets à venir étaient annoncés).
 *
 * Le vote (17/12/2026, Sarah) : une étoile rouge par membre et par projet,
 * pendant sa semaine ; les nombres restent masqués, puis les quatre projets
 * du mois se comparent une fois la quatrième semaine finie (0482).
 * L'administration peut voir le rendu avec des projets fictifs :
 * /cinecrush?exemple=semaine et /cinecrush?exemple=mois.
 */

type Crush = {
  id: string;
  semaine: string;
  cadre: string;
  project: {
    id: string;
    title: string;
    tagline: string | null;
    owner_id: string;
    owner: { full_name: string | null } | null;
    files: { storage_path: string; kind: string }[];
  } | null;
};

const dateCourte = (iso: string) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

/** La phrase de Sarah dans l'orbite d'adhésion (06/10), reprise telle quelle. */
const ACCROCHE =
  "Le chrono est lancé ! Ce StoryPitch mérite toute ton attention : tu as une semaine pour le découvrir. Laisse un avis en commentaires : ce sont de véritables tremplins magiques pour propulser les histoires !";

/**
 * Page fermée, essais de l'administration (26/12/2026, Sarah) : le faux
 * projet « Coming Soon » est le CinéCrush de la semaine en cours. Un projet
 * n'a qu'une ligne : elle est déplacée de semaine en semaine, à l'ouverture
 * de la page par l'administration. Rien n'est touché si un autre projet est
 * déjà programmé cette semaine, ni un cinquième dimanche (la base refuse).
 */
async function suivreLaSemaine(adminId: string) {
  const admin = createAdminClient();
  if (!admin) return;
  const { data: dimanche } = await admin.rpc("dimanche_de_la_semaine");
  if (typeof dimanche !== "string") return;
  const { data: deja } = await admin.from("cinecrush").select("id").eq("semaine", dimanche).maybeSingle();
  if (deja) return;
  const { data: ligne } = await admin
    .from("cinecrush")
    .select("id, semaine")
    .eq("project_id", PROJET_ESSAI_CINECRUSH)
    .maybeSingle<{ id: string; semaine: string }>();
  // Programmé sur une semaine à venir (29/12, Sarah : les quatre faux projets
  // en janvier) : il y reste, on ne le ramène pas à la semaine en cours.
  if (ligne && ligne.semaine > dimanche) return;
  if (ligne) await admin.from("cinecrush").update({ semaine: dimanche }).eq("id", ligne.id);
  else await admin.from("cinecrush").insert({ project_id: PROJET_ESSAI_CINECRUSH, semaine: dimanche, cree_par: adminId });
}

/** Le nombre d'avis montrés à la fois (26/12). */
const PAQUET_AVIS = 20;

export default async function CineCrushPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string; attente?: string; apercu?: string; exemple?: string; tri?: string; voir?: string }>;
}) {
  const { erreur, attente, apercu, exemple, tri, voir } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // CinéCrush fermé (12/12, Sarah) : la page ne s'ouvre qu'à l'administration,
  // pour ses essais. Les autres — les CinéFans qui arrivent par le lien reçu —
  // lisent le message d'attente (16/12) ; l'administration le voit avec ?apercu=1.
  if (!CINECRUSH_OUVERT) {
    const { data: administre } = user ? await supabase.rpc("is_admin") : { data: false };
    // Depuis le 26/12 (Sarah : « Rend la page visible partout ») : tout membre
    // connecté voit la page d'essai ; le message d'attente reste aux visiteurs.
    const voitLaPage = CINECRUSH_VISIBLE ? !!user : administre === true;
    // La page du visiteur telle qu'elle sera au lancement, avec les arcs du
    // récapitulatif : l'administration seule, par ?apercu=lancement.
    const apercuLancement = administre === true && apercu === "lancement";
    if (!voitLaPage || apercu === "1" || apercuLancement) {
      const avecArcs = (!user && ARCS_VISITEUR) || apercuLancement;
      // Le visiteur sans compte voit la page de la semaine, floutée (29/12,
      // Sarah) ; l'administration la retrouve par ?apercu=1.
      const vitrine = !user || apercu === "1" ? await vitrineDeLaSemaine() : null;
      return (
        <PageShell title="CinéCrush" titreCentre enTeteAnime connecte={!!user}>
          {CINECRUSH_MESSAGE_ATTENTE.map((paragraphe) => (
            <p key={paragraphe} className={`${styles.intro} ${styles.introCentre}`}>
              {paragraphe}
            </p>
          ))}
          {/* La page unique (27/12, Sarah) : les arcs du récapitulatif et la
              case « Rejoins les CinéFans » sont ce que le visiteur voit. */}
          {avecArcs && <Recapitulatif avantLancement exemple={apercuLancement && exemple === "1"} />}
          {vitrine && <VitrineCinecrush vitrine={vitrine} rejoindre="#rejoindre" libelle="Se connecter" />}
          {/* Un visiteur laisse son adresse ici aussi (17/12, Sarah), comme
              côté CinéFan de l'accueil. L'administration la voit avec ?apercu=1. */}
          {!avecArcs && (!user || apercu === "1") && <span id="rejoindre" />}
          {!avecArcs && (!user || apercu === "1") && (
            <div className={styles.caseCentre}>
            <CaseEmailAvion
              label={
                <>
                  Rejoins
                  <br />
                  les CinéFans
                </>
              }
              avionAttend
              exemple="rejoinsnous@exemple.com"
              next="/cinecrush/semaine"
              hauteur={56}
              lettre={0.27}
              cinefan
              fete
              aGauche
            />
            </div>
          )}
        </PageShell>
      );
    }
    // L'administration essaie la page avec le faux projet « Coming Soon » :
    // on le pose sur la semaine en cours, sans email à personne.
    await suivreLaSemaine(user!.id);
  }

  if (!user) {
    return (
      <PageShell title="CinéCrush" titreCentre enTeteAnime connecte={false}>
        <p className={styles.intro}>{ACCROCHE}</p>
        {/* La page unique (27/12, Sarah) : le visiteur voit les arcs du
            récapitulatif et s'inscrit par la case « Rejoins les CinéFans ». */}
        <Recapitulatif avantLancement={false} />
        {await (async () => {
          const vitrine = await vitrineDeLaSemaine();
          return vitrine ? (
            <VitrineCinecrush vitrine={vitrine} rejoindre="/connexion?next=/cinecrush/semaine" libelle="Se connecter" />
          ) : null;
        })()}
        <p className={formStyles.hint}>
          <Link href="/connexion?next=/cinecrush/semaine">Connecte-toi</Link> pour découvrir le CinéCrush de la
          semaine.
        </p>
      </PageShell>
    );
  }

  const [{ data: dimanche }, { data: fin }, { data: tousLesCrushs }, { data: estAdmin }] = await Promise.all([
    supabase.rpc("dimanche_de_la_semaine").returns<string>(),
    supabase.rpc("cinecrush_fin_de_semaine").returns<string>(),
    clientCartes(supabase)
      .from("cinecrush")
      .select(
        "id, semaine, cadre, project:projects(id, title, tagline, owner_id, owner:profiles!projects_owner_id_fkey(full_name), files:project_files(storage_path, kind))",
      )
      .order("semaine", { ascending: true })
      .returns<Crush[]>(),
    supabase.rpc("is_admin"),
  ]);
  // Avant le lancement, un membre ne voit que le faux projet (26/12, Sarah :
  // « Même si c'est avec de faux exemples ») : les semaines d'essai programmées
  // avec de vrais projets, dont les auteurs ne savent rien, restent à
  // l'administration.
  const crushs =
    CINECRUSH_OUVERT || estAdmin === true
      ? tousLesCrushs
      : (tousLesCrushs ?? []).filter((c) => c.project?.id === PROJET_ESSAI_CINECRUSH);
  // Le vote avec des projets fictifs, pour l'administration seule.
  if (estAdmin === true && (exemple === "semaine" || exemple === "mois")) {
    return (
      <PageShell title="CinéCrush" titreCentre enTeteAnime connecte>
        <p className={formStyles.hint}>
          Exemple : ces projets sont fictifs, toi seule les vois. Rien n&apos;est enregistré.{" "}
          <Link href={`/cinecrush/semaine?exemple=${exemple === "mois" ? "semaine" : "mois"}`}>
            {exemple === "mois" ? "Voir pendant la semaine" : "Voir la fin du mois"}
          </Link>
        </p>
        {exemple === "mois" ? (
          <p className={styles.slate}>
            <Link href="/cinecrush/slate?exemple=1">CinéCrush Line-up</Link>
          </p>
        ) : (
          <section>
            <h2 className={styles.titre}>Projet 3</h2>
            <div className={`${semaine.barreVitrine} ${semaine.barreSansFilm}`}>
              <NoteEtoiles cinecrushId={null} depart={null} avecFilm={false} />
            </div>
            <QuatreDuMois
              cases={[
                { id: "e1", titre: "Projet 1", etat: "masque" },
                { id: "e2", titre: "Projet 2", etat: "masque" },
                { id: "e3", titre: "Projet 3", etat: "encours" },
                { id: "e4", titre: null, etat: "avenir" },
              ]}
            />
          </section>
        )}
      </PageShell>
    );
  }

  // Les noms (porteurs des projets, auteurs des avis) : un membre ne lit plus
  // le profil des autres dans la base (0258), le serveur les lit pour la page.
  const nomsDe = async (ids: (string | null | undefined)[]) => {
    const uniques = [...new Set(ids.filter((x): x is string => !!x))];
    if (uniques.length === 0) return new Map<string, string | null>();
    const { data } = await clientProfils(supabase)
      .from("profiles")
      .select("id, full_name, first_name, category")
      .in("id", uniques);
    // Un CinéFan signe de son prénom seul (07/12, Sarah : son nom « ne
    // s'affiche pas ») — même s'il a été repris de WFG 1 avec un nom complet.
    return new Map(
      ((data ?? []) as { id: string; full_name: string | null; first_name: string | null; category: string | null }[]).map(
        (p) => [
          p.id,
          p.category === "cinephile"
            ? p.first_name?.trim() || p.full_name?.trim().split(/\s+/)[0] || null
            : p.full_name,
        ],
      ),
    );
  };
  const porteurs = await nomsDe((crushs ?? []).map((c) => c.project?.owner_id));
  for (const c of crushs ?? []) {
    if (c.project) c.project.owner = { full_name: porteurs.get(c.project.owner_id) ?? null };
  }
  const dimancheEnCours = dimanche as unknown as string;
  const finMs = fin ? Date.parse(fin as unknown as string) : Date.now();
  // La semaine en cours d'abord, puis du plus récent au plus ancien ;
  // rien de ce qui vient.
  const liste = (crushs ?? [])
    .filter((c) => c.project && c.semaine <= dimancheEnCours)
    .sort((a, b) => (a.semaine < b.semaine ? 1 : -1));
  const enCours = liste.find((c) => c.semaine === dimancheEnCours) ?? null;

  // Le long métrage proposé avec le projet de la semaine (26/12, Sarah ;
  // 0506). La base de films est fermée aux membres : le serveur lit, la page
  // ne reçoit que le titre, le réalisateur et l'année.
  const { data: crushFilm } = enCours
    ? await clientCartes(supabase)
        .from("cinecrush")
        .select("film:films_cnc(titre, titre_affiche, realisateur, annee_sortie, annee_agrement, video_vimeo, bande_annonce, realisateur_bio, realisateur_portrait)")
        .eq("id", enCours.id)
        .maybeSingle<{
          film: {
            titre: string;
            titre_affiche: string | null;
            realisateur: string | null;
            annee_sortie: number | null;
            annee_agrement: number | null;
            video_vimeo: string | null;
            bande_annonce: string | null;
            realisateur_bio: string | null;
            realisateur_portrait: string | null;
          } | null;
        }>()
    : { data: null };
  const filmProche = crushFilm?.film ?? null;
  // Le talent a vu le CinéCrush de la semaine : le rappel en fenêtre des
  // Galaxies ne s'affiche plus pour lui (24/11, Sarah, migration 0326).
  if (enCours) {
    await createAdminClient()
      ?.from("cinecrush_visites")
      .upsert({ profile_id: user.id, semaine: dimancheEnCours }, { onConflict: "profile_id,semaine", ignoreDuplicates: true });
  }

  // Le stockage est privé : les vignettes sont signées pour une heure.
  const chemins = liste
    .map((c) => c.project!.files.find((f) => f.kind === "vignette")?.storage_path)
    .filter((c): c is string => Boolean(c));
  const { data: signes } = chemins.length
    ? await supabase.storage.from("project-media").createSignedUrls(chemins, 60 * 60)
    : { data: [] };
  const urlDe = new Map((signes ?? []).map((s) => [s.path, s.signedUrl]));
  const vignetteDe = (c: Crush) => {
    const chemin = c.project!.files.find((f) => f.kind === "vignette")?.storage_path;
    return chemin ? (urlDe.get(chemin) ?? null) : null;
  };

  // Le StoryPitch de la semaine : la base le rend à tout membre connecté
  // (peut_voir_videopitch, migration 0204). Avec lui, le portrait de l'auteur,
  // en miniature faite par le serveur.
  const [{ data: videopitch }, { data: porteur }] = enCours
    ? await Promise.all([
        supabase
          .from("project_videopitchs")
          .select("videopitch_fr, videopitch_en")
          .eq("project_id", enCours.project!.id)
          .maybeSingle<{ videopitch_fr: string | null; videopitch_en: string | null }>(),
        clientProfils(supabase)
          .from("profiles")
          .select("avatar_url")
          .eq("id", enCours.project!.owner_id)
          .maybeSingle<{ avatar_url: string | null }>(),
      ])
    : [{ data: null }, { data: null }];
  // Un faux projet d'essai sans vidéo montre une image dans l'écran (29/12, Sarah).
  const cheminImage =
    enCours && !videopitch?.videopitch_fr && !videopitch?.videopitch_en ? IMAGES_STORYPITCH_ESSAI[enCours.project!.id] : undefined;
  const imageStoryPitch = cheminImage
    ? ((await createAdminClient()?.storage.from("project-media").createSignedUrl(cheminImage, 60 * 60))?.data?.signedUrl ?? null)
    : null;

  const { data: avisBruts } = enCours
    ? await supabase
        .from("cinecrush_commentaires")
        .select("id, parent_id, auteur_id, contenu, statut, cree_le, auteur:profiles!cinecrush_commentaires_auteur_id_fkey(full_name)")
        .eq("cinecrush_id", enCours.id)
        .neq("statut", "retire")
        .order("cree_le", { ascending: true })
        .returns<Avis[]>()
    : { data: [] };
  // Les pouces de chaque avis (07/12, Sarah, « le système de YouTube »).
  const tousLesAvis = avisBruts ?? [];
  const { data: pouces } =
    tousLesAvis.length > 0
      ? await supabase
          .from("cinecrush_pouces")
          .select("commentaire_id, profile_id")
          .in("commentaire_id", tousLesAvis.map((a) => a.id))
          .returns<{ commentaire_id: string; profile_id: string }[]>()
      : { data: [] as { commentaire_id: string; profile_id: string }[] };
  for (const a of tousLesAvis) {
    const siens = (pouces ?? []).filter((p) => p.commentaire_id === a.id);
    a.pouces = siens.length;
    a.pouceDeMoi = siens.some((p) => p.profile_id === user.id);
  }
  // Le tri et les paquets (26/12, Sarah : des centaines d'avis attendus,
  // « Oui aussi pour les meilleurs commentaires ») : les plus appréciés
  // d'abord, ou les plus récents ; les miens toujours en tête ; vingt à la
  // fois. Les réponses suivent leur avis, dans l'ordre où elles sont venues.
  const triRecents = tri === "recents";
  const racines = tousLesAvis
    .filter((a) => !a.parent_id)
    .sort((x, y) => {
      const mien = Number(y.auteur_id === user.id) - Number(x.auteur_id === user.id);
      if (mien) return mien;
      if (!triRecents && (y.pouces ?? 0) !== (x.pouces ?? 0)) return (y.pouces ?? 0) - (x.pouces ?? 0);
      return y.cree_le.localeCompare(x.cree_le);
    });
  const combien = Math.min(Math.max(Number.parseInt(voir ?? "", 10) || PAQUET_AVIS, PAQUET_AVIS), 2000);
  const racinesMontrees = racines.slice(0, combien);
  const montrees = new Set(racinesMontrees.map((a) => a.id));
  const avis = [...racinesMontrees, ...tousLesAvis.filter((a) => a.parent_id && montrees.has(a.parent_id))];
  const totalAvis = tousLesAvis.filter((a) => a.statut === "publie").length;
  // Noms, photos et « Invité par Prénom » (25/12, Sarah) : seulement pour
  // les avis affichés.
  const idsSignataires = [...new Set(avis.map((a) => a.auteur_id))];
  const [signataires, photos, invitants] = await Promise.all([
    nomsDe(idsSignataires),
    avatarsDe(supabase, idsSignataires),
    invitantsDe(idsSignataires),
  ]);
  for (const a of avis) {
    a.auteur = { full_name: signataires.get(a.auteur_id) ?? null };
    a.invitePar = invitants.get(a.auteur_id);
    a.avatar = photos.get(a.auteur_id) ?? { src: null, lettre: "?" };
  }

  // Mon étoile sur le projet de la semaine ; l'auteur ne vote pas pour le sien.
  const [{ data: monVote }, { data: estLeMien }] = enCours
    ? await Promise.all([
        supabase.from("cinecrush_votes").select("note").eq("cinecrush_id", enCours.id).maybeSingle<{ note: number }>(),
        supabase.rpc("cinecrush_est_le_mien", { p_cinecrush: enCours.id }),
      ])
    : [{ data: null }, { data: null }];
  // Le film cadeau (27/12, Sarah : « Il faut avoir vu le storypitch ET avoir
  // voté pour débloquer le film ») : c'est le serveur qui décide, la vidéo du
  // film ne part pas vers la page avant. Un projet sans StoryPitch ne peut
  // pas l'exiger ; l'auteur du projet, qui ne vote pas pour lui-même, voit le
  // film. L'administration vote comme tout le monde (29/12/2026, Sarah :
  // « Oui, comme tous ») : elle voit ainsi la page d'un membre.
  const { data: storypitchVu } = enCours
    ? await supabase.from("cinecrush_storypitch_vus").select("vu_le").eq("cinecrush_id", enCours.id).maybeSingle()
    : { data: null };
  const aStoryPitch = Boolean(videopitch?.videopitch_fr || videopitch?.videopitch_en);
  const filmDebloque =
    estLeMien === true || (!!monVote && (!!storypitchVu || !aStoryPitch));

  // Les quatre du mois en cours, sans nombre. Ce qui vient reste une surprise.
  const casesDuMois: CaseDuMois[] = [];
  if (enCours && !sansProjet(dimancheEnCours)) {
    const rangEnCours = rangDansLeMois(dimancheEnCours);
    for (let rang = 1; rang <= 4; rang++) {
      const c = liste.find((x) => moisDe(x.semaine) === moisDe(dimancheEnCours) && rangDansLeMois(x.semaine) === rang);
      if (rang > rangEnCours) casesDuMois.push({ id: `rang-${rang}`, titre: null, etat: "avenir" });
      else if (c)
        casesDuMois.push({
          id: c.id,
          titre: c.project!.title,
          lien: `/projet/${c.project!.id}`,
          vignette: vignetteDe(c),
          etat: rang === rangEnCours ? "encours" : "masque",
        });
    }
  }

  // Le dernier mois fini : son classement est sur le CinéCrush Line-up (27/12,
  // Sarah), où les notes se dévoilent. Ici, seulement le lien. Les mois
  // d'essai d'avant le premier Slate restent à l'administration.
  const dernierMois = liste.map((c) => moisDe(c.semaine)).find((m) => moisFini(m, dimancheEnCours));
  const blocResultats =
    dernierMois && (estAdmin === true || (CINECRUSH_OUVERT && dernierMois >= PREMIER_MOIS_SLATE)) ? (
      <p className={styles.slate}>
        <Link href={`/cinecrush?mois=${dernierMois}`}>CinéCrush Line-up — {nomDuMois(dernierMois)}</Link>
      </p>
    ) : null;

  const etapes: EtapeFrise[] = liste.map((c) => {
    const passe = c.semaine < dimancheEnCours;
    const vignette = vignetteDe(c);
    return {
      id: c.id,
      visuel: vignette ? { src: vignette, alt: c.project!.title, forme: "affiche" as const } : undefined,
      etiquette: passe ? "CinéCrush" : "Cette semaine",
      titre: dateCourte(c.semaine),
      detail: (
        <span>
          <Link href={`/projet/${c.project!.id}`}>{c.project!.title}</Link>
          {c.project!.owner?.full_name ? <> — {c.project!.owner.full_name}</> : null}
        </span>
      ),
      passe,
    };
  });
  const imageFrise =
    (enCours && vignetteDe(enCours)) ||
    liste.map(vignetteDe).find((v): v is string => Boolean(v)) ||
    "/association/rencontres/02.jpg";
  const annees = [...new Set(liste.map((c) => c.semaine.slice(0, 4)))].sort();

  return (
    <PageShell title="CinéCrush" titreCentre enTeteAnime connecte>
      {/* Avant le lancement, le membre lit le texte de Sarah du 26/12 au-dessus
          du faux projet (« Je ne vois pas mon texte pour le CinéCrush »). */}
      {CINECRUSH_OUVERT ? (
        <p className={styles.intro}>{ACCROCHE}</p>
      ) : (
        CINECRUSH_MESSAGE_ATTENTE.map((paragraphe) => (
          <p key={paragraphe} className={styles.intro}>
            {paragraphe}
          </p>
        ))
      )}

      {!enCours && blocResultats}
      {!enCours && !(blocResultats && sansProjet(dimancheEnCours)) && (
        <div className={styles.vide}>
          Pas de CinéCrush cette semaine.
          {estAdmin ? (
            <>
              {" "}
              <Link href="/admin/cinecrush">Programmer une semaine</Link>.
            </>
          ) : null}
        </div>
      )}
      {enCours && (
        <section>
          <p className={styles.semaine}>
            Semaine du {dateCourte(enCours.semaine)}
          </p>
          <h2 className={styles.titre}>
            <Link href={`/projet/${enCours.project!.id}`}>{enCours.project!.title}</Link>
          </h2>
          {enCours.project!.tagline && <p className={styles.tagline}>{enCours.project!.tagline}</p>}
          <Chrono finMs={finMs} />
          {/* Un seul lecteur, la note sur 5, le film offert (27/12, maquette de Sarah). */}
          <SemaineCinecrush
            image={imageStoryPitch}
            cinecrushId={enCours.id}
            titre={enCours.project!.title}
            storypitch={{ fr: videopitch?.videopitch_fr ?? null, en: videopitch?.videopitch_en ?? null }}
            auteur={{
              nom: enCours.project!.owner?.full_name ?? null,
              photo: porteur?.avatar_url ? photoMiniature(porteur.avatar_url) : null,
            }}
            vuDepart={!!storypitchVu}
            noteDepart={monVote?.note ?? null}
            peutVoter={estLeMien !== true}
            debloque={filmDebloque}
            film={
              filmProche
                ? {
                    titre: filmProche.titre_affiche || filmProche.titre,
                    infos: [prenomAvantNom(filmProche.realisateur), filmProche.annee_sortie ?? filmProche.annee_agrement]
                      .filter(Boolean)
                      .join(" · "),
                    realisateur: prenomAvantNom(filmProche.realisateur) || null,
                    affiche: `/api/films/affiche-cinecrush?id=${enCours.id}`,
                    portrait: filmProche.realisateur_portrait ? `/api/films/realisateur-cinecrush?id=${enCours.id}` : null,
                    bio: filmProche.realisateur_bio,
                    bandeAnnonce: lecteurBandeAnnonce(filmProche.bande_annonce),
                    vimeo: filmDebloque ? filmProche.video_vimeo : null,
                  }
                : null
            }
          />

          {/* La collection de cadres (26/12, Sarah) : l'administration choisit ici
              celui de la carte des Galaxies pour la semaine. */}
          {estAdmin === true && (
            <form action={choisirCadre} className={styles.cadres}>
              <input type="hidden" name="cinecrush_id" value={enCours.id} />
              <span>Cadre dans les Galaxies</span>
              {CADRES.map((c) => (
                <button key={c.value} type="submit" name="cadre" value={c.value} aria-pressed={enCours.cadre === c.value}>
                  {c.label}
                </button>
              ))}
              <Link href="/galaxies">Voir dans les Galaxies</Link>
            </form>
          )}

          {/* Les personnages et les films d'inspiration, en cartes. */}
          <FicheProjet
            params={Promise.resolve({ id: enCours.project!.id })}
            searchParams={Promise.resolve({})}
            pourCinecrush
          />
          <QuatreDuMois cases={casesDuMois} />

          <Commentaires
            cinecrushId={enCours.id}
            auteurProjetId={enCours.project!.owner_id}
            moi={user.id}
            avis={avis}
            total={totalAvis}
            tri={triRecents ? "recents" : "apprecies"}
            montres={racinesMontrees.length}
            reste={racines.length - racinesMontrees.length}
            erreur={erreur}
            attente={attente === "1"}
          />
        </section>
      )}

      {enCours && blocResultats}

      {liste.length > 0 && (
        <section>
          <h2 className={styles.friseTitre}>Les CinéCrush</h2>
          <p className={styles.friseNote}>Celui de la semaine, puis les précédents.</p>
          <Frise
            etapes={etapes}
            titre="CinéCrush"
            periode={annees.length > 1 ? `${annees[0]} — ${annees[annees.length - 1]}` : annees[0]}
            image={imageFrise}
            imageAlt={enCours ? enCours.project!.title : "CinéCrush"}
            imagePaysage
          />
        </section>
      )}
    </PageShell>
  );
}
