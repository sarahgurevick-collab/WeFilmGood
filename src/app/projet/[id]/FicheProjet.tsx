import AjouterUnTalent from "./AjouterUnTalent";
import CartesProjet from "../../cinecrush/CartesProjet";
import CarteMatch from "../CarteMatch";
import { chargerMatch } from "../match";
import BandeauEnregistre from "@/components/BandeauEnregistre";
import { PERSONNAGE_LISIBLE } from "@/lib/personnage-lisible";
import { ordonnerPersonnages } from "./ordre-personnages";
import Link from "next/link";
import { cookies, headers } from "next/headers";
import { langueDuCookie } from "@/lib/langue-cookie";
import { notFound, redirect } from "next/navigation";
import LabelWFG from "@/components/LabelWFG";
import PageShell from "@/components/PageShell";
import FicheFermee from "./FicheFermee";
import formStyles from "@/components/form.module.css";
import PartageProjet from "./PartageProjet";
import CartePostale from "./CartePostale";
import { estAdresseFictive } from "@/lib/sans-adresse";
import { choisirVisibilite, envoyerLaCarte, setShareLink } from "./actions";
import labelStyles from "./label.module.css";
import { type MembreEquipe, type PersonnageCadre } from "./CadreEquipe";
import TambourProjet from "./TambourProjet";
import { prendreLaPlace } from "@/app/admin/profils/prise-de-place";
import LibelleSelection, { LignePartenariats, estPartenaire } from "../LibelleSelection";
import Surligne from "@/components/Surligne";
import { propositionsDuProjet } from "@/lib/lieux";
import tambourStyles from "./tambour.module.css";
import { niveauDuPersonnage } from "@/lib/niveau-personnage";
import { motsDeRecherche } from "@/app/galaxies/mot-trouve";
import EtatDeLecture, { type Etat } from "@/components/EtatDeLecture";
import { createClient } from "@/lib/supabase/server";
import profilStyles from "@/app/profil/profil.module.css";
import { AUDIENCES, AVANCEMENTS, BUDGETS } from "../ChampsFiche";
import { signerImages } from "./fichiers";
import { chargerFiches } from "./fiches-donnees";
import presentation from "./presentation.module.css";
import { nomDeLangue } from "@/lib/langues";
import { nomDuPays } from "@/lib/pays";
import { lecteurBandeAnnonce } from "@/lib/videopitch";
import { type EtatGravity } from "./BarreGravity";
import { ContenuCouverture } from "./CouvertureProjet";
import couvStyles from "./couverture.module.css";
import { compterArchives } from "@/lib/archives-lecture";
import { photoNette } from "@/lib/photo";
import { filmsCitesReconnus } from "@/lib/affiches-films";
import { autresProjetsDuPorteur } from "./autres-projets";
import { clientCartes, clientProfils, createAdminClient } from "@/lib/supabase/admin";
import { assezDecrit, aCocheLeMetier, comedypitchsDuProjet, projetAccepte } from "@/lib/comedypitch";
import { musicpitchsDuProjet, peutDeposerMusicPitch } from "@/lib/musicpitch";
import BlocMusicPitch from "./BlocMusicPitch";
import Explication from "@/components/Explication";
import PlafondAtteint, { PourquoiLePlafond, type EtatOuvertures } from "./PlafondAtteint";
import comedyStyles from "./comedypitch.module.css";
import { lienPdfAuLieuDe } from "@/lib/coffre";
import { textesDuProjet } from "@/lib/textes-projet";

const FORMATS_LISIBLES: Record<string, string> = {
  long_metrage: "Long métrage",
  court_metrage: "Court métrage",
  serie: "Série",
  immersif_360_vr: "Format immersif (360/VR)",
};
// Formats sans budget ni audience : le court métrage (27/09) et le format immersif 360/VR (09/11, Sarah).
const SANS_BUDGET_NI_AUDIENCE = ["court_metrage", "immersif_360_vr"];

type Project = {
  id: string;
  title: string;
  ancien_titre: string | null;
  decors_recherche: string[] | null;
  tagline: string | null;
  logline: string | null;
  synopsis: string | null;
  format: string | null;
  language: string | null;
  country: string | null;
  status: string;
  bandeau: string | null;
  trailer_url: string | null;
  visible_pour: string[] | null;
  owner_id: string;
  legacy_id: string | null;
  genre_slug: string | null;
  postures: string[] | null;
  techniques: string[] | null;
  budget_range: string | null;
  progress_stage: string | null;
  target_audience: string | null;
  share_code: string | null;
  has_awards: boolean;
  awards_detail: string | null;
  genre: { label_fr: string } | null;
};

const BUDGET_LISIBLE = Object.fromEntries(BUDGETS.map((b) => [b.value, b.label]));
const AUDIENCE_LISIBLE = Object.fromEntries(AUDIENCES.map((a) => [a.value, a.label]));




/**
 * La fiche projet (la page /projet/[id] ne fait que l'appeler).
 *
 * `pourCinecrush` (27/12/2026, Sarah) : sur la page CinéCrush, sous le lecteur,
 * seulement les cartes des personnages (« importants ») et des films
 * d'inspiration du projet de la semaine — ni roulette (« je peux complètement
 * supprimer cet effet de roue »), ni équipe, ni moodboard. Ouvert à tout
 * membre connecté, CinéFan compris. Aucune vue n'est comptée.
 */
export default async function FicheProjet({
  params,
  searchParams,
  pourCinecrush = false,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ message?: string; enregistre?: string; depuis?: string; personnage?: string; q?: string }>;
  pourCinecrush?: boolean;
}) {
  const { id } = await params;
  const { enregistre, personnage, message, q } = await searchParams;
  // Venu d'une recherche des Galaxies : les mots cherchés sont en rouge
  // sur la fiche, titre, tagline et résumé (02/11, Sarah).
  const motsCherches = motsDeRecherche(q ?? "").map((m) => m.norme);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Aucune fiche n'est lisible sans compte : les auteurs protègent leur
  // travail et certaines photos portent des droits à l'image. Le seul
  // chemin public vers un projet est le lien de partage, que son auteur
  // décide d'émettre. On redirige avant d'interroger la base, sinon le
  // visiteur reçoit une page « introuvable » au lieu d'une invitation.
  if (!user) {
    redirect(`/connexion?next=/projet/${id}`);
  }

  const { data: project } = await supabase
    .from("projects")
    .select(
      "id, title, ancien_titre, tagline, format, genre_slug, postures, techniques, budget_range, target_audience, progress_stage, language, country, status, bandeau, trailer_url, visible_pour, owner_id, share_code, legacy_id, has_awards, awards_detail, decors_recherche, genre:genres(label_fr)",
    )
    .eq("id", id)
    .maybeSingle<Project>();

  if (!project) {
    // La base ne donne pas ce projet à ce membre (0260). S'il existe et
    // qu'il est dans les Galaxies, c'est qu'il faut une adhésion pour l'ouvrir.
    const { data: existe } = await clientCartes(supabase)
      .from("projects")
      .select("id")
      .eq("id", id)
      .eq("is_public", true)
      .maybeSingle();
    if (pourCinecrush) return null;
    if (!existe) notFound();
    return <FicheFermee supabase={supabase} projetId={id} />;
  }

  const isOwner = user?.id === project.owner_id;

  // Le plafond d'ouvertures (01/01/2027, Sarah : « 10 ouvertures par jour », contre
  // l'aspiration des fiches personnages par un robot ou une IA) : la base compte
  // chaque nouvelle fiche, et ne rend les personnages que d'une fiche ouverte (0531).
  // Ses projets, son équipe, un projet ouvert avec un soleil et le CinéCrush ne comptent pas.
  const { data: ouvertureBrute } = isOwner ? { data: null } : await supabase.rpc("ouvrir_fiche", { p_project: id });
  const ouvertureFiche = (ouvertureBrute ?? null) as EtatOuvertures | null;
  if (ouvertureFiche && !ouvertureFiche.ouverte && ouvertureFiche.motif === "plafond") {
    return pourCinecrush ? null : <PlafondAtteint etat={ouvertureFiche} projetId={id} />;
  }
  // La logline et le synopsis ne se lisent plus en direct dans la table (0532) :
  // la base les rend ici, pour une fiche ouverte.
  Object.assign(project, await textesDuProjet(supabase, id));

  // Le StoryPitch réservé à certains métiers (27/09) : un porteur adhérent
  // peut le cacher aux autres. La fiche, elle, reste visible de tous.
  let videopitchVisible = true;
  if (project.visible_pour) {
    const { data: visible } = await supabase.rpc("projet_visible_pour_moi", {
      p_owner: project.owner_id,
      p_visible: project.visible_pour,
    });
    videopitchVisible = visible !== false;
  }
  const { data: porteurAdherent } = isOwner
    ? await supabase.rpc("a_une_adhesion_active", { p_profile_id: project.owner_id })
    : { data: false };
  const { data: metiers } = isOwner
    ? await supabase
        .from("roles")
        .select("slug, label_fr")
        // Les métiers du site (lecteur, agent, diffuseur… sont au-delà de 90).
        .lt("position", 90)
        .order("position")
    : { data: null };

  // Les fiches héritées de l'ancienne plateforme gardent leurs textes, même
  // au-delà des 300/600 caractères de WFG 2 ; l'encadré qui l'expliquait à
  // l'auteur a été retiré (Sarah, 10/11 : « l'auteur comprendra tout seul »).

  const entetes = await headers();
  const hote = entetes.get("host") ?? "localhost:3000";
  const origine = `${hote.startsWith("localhost") ? "http" : "https"}://${hote}`;

  const { data: characters } = await supabase
    .from("characters")
    .select("id, name, actor_name, photo_path, photo_x, photo_y, photo_proposee, character_type, gender, age_range, biography, legacy_id, created_at, age_tranche, taille, corpulence, cheveux_couleur, yeux, allure, origine")
    .eq("project_id", id)
    // L'ordre est fait ensuite par ordonnerPersonnages (principaux, comédien
    // associé, femmes / photo et description, ordre de WFG 1).
    .returns<
      {
        id: string;
        name: string;
        actor_name: string | null;
        legacy_id: number | null;
        created_at: string;
        photo_path: string | null;
        photo_x: number;
        photo_y: number;
        photo_proposee: boolean;
        character_type: string | null;
        gender: string | null;
        age_range: string | null;
        biography: string | null;
        age_tranche: string | null;
        taille: string | null;
        corpulence: string | null;
        cheveux_couleur: string | null;
        yeux: string | null;
        allure: string | null;
        origine: string | null;
      }[]
    >();

  const { data: estAdmin } = await supabase.rpc("is_admin");

  // Une fiche ouverte est une vue (03/10) : une fois par membre et par projet,
  // l'équipe comptée ; la base écarte l'auteur, l'administration et les lecteurs.
  // Le nombre de vues n'est donné qu'à l'auteur et à l'administration.
  if (!isOwner && !pourCinecrush) await supabase.rpc("enregistrer_vue", { p_projet: id });
  // Le nombre de vues n'est montré qu'à l'administration, sur toutes les
  // fiches (Sarah, 20/12/2026 : « UNIQUEMENT pour moi » ; « 0 vue » ferait
  // peur à l'auteur). La base le donnerait aussi à l'auteur (compter_vues) :
  // c'est ici qu'on ne le lui demande plus.
  const { data: nbVues } =
    estAdmin === true ? await supabase.rpc("compter_vues", { p_projet: id }) : { data: null };
  // Les sélections de la Maison des Scénaristes (Cannes 2019, PCDV 2022…)
  // et les comédiens envisagés par l'auteur, repris de WFG 1 (28/09) :
  // visibles des membres, et filtres de la recherche avancée.
  const [{ data: selections }, { data: comediens }] = await Promise.all([
    supabase.from("project_selections").select("libelle").eq("project_id", id).order("libelle"),
    supabase.from("project_actors").select("libelle").eq("project_id", id).order("libelle"),
  ]);


  // « Où en est mon projet ? » — la réponse que l'auteur allait chercher
  // par e-mail auprès de l'administration.
  const { data: etatBrut } = await supabase.rpc("etat_de_lecture", { p_project_id: id });
  const etatLecture = ((etatBrut ?? []) as {
    etat: Etat;
    depose_le: string | null;
  }[])[0];

  const { data: fichiers } = await supabase
    .from("project_files")
    .select("id, kind, storage_path, original_name")
    .eq("project_id", id)
    .order("uploaded_at", { ascending: true })
    .returns<{ id: string; kind: string; storage_path: string; original_name: string | null }[]>();

  // L'image de présentation (la dernière déposée), le mood board et les
  // portraits : le stockage est privé, on signe les adresses pour une heure.
  const vignette = (fichiers ?? []).filter((f) => f.kind === "vignette").at(-1) ?? null;
  // Autant de photos qu'on veut (14/10, Sarah ; neuf au plus avant), on
  // les affiche toutes, le cadre défile.
  const moodboard = (fichiers ?? []).filter((f) => f.kind === "moodboard");
  const urls = await signerImages(supabase, [
    vignette?.storage_path,
    ...moodboard.map((m) => m.storage_path),
    ...(characters ?? []).map((c) => c.photo_path),
  ]);
  const urlVignette = vignette ? (urls.get(vignette.storage_path) ?? null) : null;

  // Le scénario depuis la barre Admin (02/11, Sarah : « tellement plus
  // rapide » que de passer par l'écran des membres) : lien signé une heure,
  // ouvert dans un nouvel onglet (pas de téléchargement, son choix).
  // La date de dépôt sur WFG 1 (0406), pour la barre Admin : auteur et administration seulement.
  const deposeWfg1Le =
    estAdmin === true
      ? ((await supabase.from("projets_depot_wfg1").select("depose_le").eq("project_id", id).maybeSingle<{ depose_le: string }>())
          .data?.depose_le ?? null)
      : null;
  const scenario = (fichiers ?? []).filter((f) => f.kind === "scenario").at(-1) ?? null;
  const urlScenario =
    estAdmin === true && scenario
      ? lienPdfAuLieuDe((await supabase.storage.from("scenarios").createSignedUrl(scenario.storage_path, 60 * 60)).data?.signedUrl, scenario.storage_path)
      : null;
  // Les autres documents joints au projet (synopsis, dossiers, annexes) : des
  // liens signés pour l'administration, nommés d'après le fichier (19/11).
  const documentsJoints =
    estAdmin === true
      ? (
          await Promise.all(
            (fichiers ?? [])
              .filter((f) => f.kind === "document")
              .map(async (f) => ({
                id: f.id,
                nom: f.original_name ?? "Document",
                url: lienPdfAuLieuDe((await supabase.storage.from("scenarios").createSignedUrl(f.storage_path, 60 * 60)).data?.signedUrl, f.storage_path),
              })),
          )
        ).filter((d) => d.url)
      : [];
  // Les fiches de lecture (héritées et publiées) : la base ne les rend
  // qu'à l'auteur et à l'administration. Un bouton y mène s'il y en a.
  const fiches = isOwner || estAdmin ? await chargerFiches(supabase, id) : [];
  // Les archives de lecture : l'administration seulement, même si elle est l'auteur.
  const nbArchives = estAdmin === true ? await compterArchives(id) : 0;

  const { data: auteur } = await clientProfils(supabase)
    .from("profiles")
    .select("id, full_name, display_name")
    .eq("id", project.owner_id)
    .maybeSingle<{ id: string; full_name: string | null; display_name: string | null }>();

  // Les talents que l'auteur a déclarés sur son projet, identifiés par
  // leur adresse. La règle d'accès limite déjà la lecture à l'auteur,
  // aux invités et à l'administration.
  const { data: talents } = await supabase
    .from("project_co_authors")
    .select("id, invited_email, profile_id, status, role:roles(label_fr)")
    .eq("project_id", id)
    .returns<
      {
        id: string;
        invited_email: string;
        profile_id: string | null;
        status: string;
        role: { label_fr: string } | null;
      }[]
    >();


  // L'équipe : l'auteur et les talents qui ont accepté d'être rattachés
  // au projet. Tant que la fonction manque dans la base, l'auteur seul.
  const { data: equipeBrut, error: sansEquipe } = await supabase.rpc("equipe_projet", {
    p_project_id: id,
  });
  const equipe: MembreEquipe[] = sansEquipe
    ? [
        {
          cle: project.owner_id,
          profileId: project.owner_id,
          nom: auteur?.display_name ?? auteur?.full_name ?? "L'auteur",
          role: null,
          enAttente: null,
        },
      ]
    : ((equipeBrut ?? []) as { profile_id: string; nom: string | null; role: string | null }[]).map(
        (m) => ({ cle: m.profile_id, profileId: m.profile_id, nom: m.nom ?? "Membre", role: m.role, enAttente: null }),
      );
  // L'auteur et l'administration voient aussi les invitations en attente.
  // Un talent repris de WFG 1 par son adresse (0166, 19/10) a un profil
  // vide, sans nom : la base ne le compte pas dans l'équipe tant qu'il ne
  // s'est pas inscrit, mais la carte des Galaxies le montre (lettre du
  // métier). Ici, il apparaît « Pas encore inscrit » (Sarah, 08/11/2026).
  if (isOwner || estAdmin) {
    for (const t of talents ?? []) {
      if (t.status === "accepte" && t.profile_id && equipe.some((m) => m.profileId === t.profile_id)) continue;
      if (t.status === "refuse") continue;
      equipe.push({
        cle: t.id,
        profileId: t.profile_id,
        nom: t.invited_email,
        role: t.role?.label_fr ?? null,
        enAttente: t.profile_id && t.status !== "accepte" ? "Invitation envoyée" : "Pas encore inscrit",
      });
    }
  }

  // Sans adhésion (02/10, décision de Sarah) : pas de StoryPitch, pas de
  // message à l'auteur, pas de noms ni de liens vers les profils, et les
  // photos de l'équipe floutées. L'auteur, son équipe, l'administration
  // et les adhérents voient tout.
  const dansEquipe = !!user && equipe.some((m) => m.profileId === user.id && !m.enAttente);
  const { data: adherent } = user
    ? await supabase.rpc("a_une_adhesion_active", { p_profile_id: user.id })
    : { data: false };
  // Depuis le 12/11 : ce n'est plus l'adhésion qui ouvre tout, mais le
  // Gravity dépensé sur CE projet (règle du 11/11 : 1 projet par jour, et
  // pour lui « tout s'ouvre »). La base applique la même règle.
  const { data: ouverture } = user
    ? await supabase
        .from("gravity_ouvertures")
        .select("ouvert_le")
        .eq("profile_id", user.id)
        .eq("project_id", id)
        .maybeSingle<{ ouvert_le: string }>()
    : { data: null };
  const chezSoi = isOwner || estAdmin === true || dansEquipe;
  // Sans adhésion, la fiche ne s'ouvre pas (12/11, Sarah) : on ne voit des
  // projets que leur carte. Rien de la fiche ne part vers le navigateur.
  // Exception (13/11, Sarah) : la fiche du CinéCrush de la semaine s'ouvre à
  // tous les membres — c'est là que les comédiens déposent leur ComedyPitch.
  // Sans adhésion elle reste « restreinte » (noms de l'équipe, contact).
  const service = createAdminClient();
  const reglesComedy = service
    ? await projetAccepte(service, { id: project.id, owner_id: project.owner_id })
    : { cinecrush: false, accepte: false };
  // Pour l'adhérent, le CinéCrush de la semaine s'ouvre sans soleil (15/11,
  // Sarah : « l'adhésion donnerait les contacts partout ») : équipe et
  // contact. La base applique la même règle (0280) ; la semaine finie, la
  // fiche redevient restreinte tant qu'il n'y a pas dépensé de soleil.
  // Le match d'un de ses projets n'ouvre plus rien tout seul (12/12, 0446) : le
  // match offert du mois ouvre la fiche pour de bon, comme un soleil ; cette
  // question à la base répond donc toujours non.
  const { data: matchOuvert } =
    user && adherent === true && !chezSoi && !ouverture
      ? await supabase.rpc("match_ouvert_pour_moi", { p_project_id: id })
      : { data: false };
  // Les sélections ouvertes (27/12, Sarah : PCDV 2027 et Clermont 2027,
  // « tout est ouvert, la messagerie aussi ») : comme un projet ouvert avec
  // un soleil, pour tous les talents. La liste est en base
  // (selections_ouvertes, 0512), qui applique la même règle.
  const { data: ouvertATousBrut } = user
    ? await supabase.rpc("projet_ouvert_a_tous", { p_project_id: id })
    : { data: false };
  const ouvertATous = ouvertATousBrut === true;
  const restreint = !chezSoi && !ouverture && !ouvertATous && !(reglesComedy.cinecrush && adherent === true) && matchOuvert !== true;
  if (!chezSoi && !ouverture && adherent !== true && !reglesComedy.cinecrush && !pourCinecrush && !ouvertATous) {
    return <FicheFermee supabase={supabase} projetId={project.id} />;
  }
  // Sur la page CinéCrush, l'équipe n'est pas voilée (27/12) : nom, photo et
  // biographie se lisent, comme sur l'accueil. Écrire reste « restreint ».
  const voile = restreint && !pourCinecrush;
  let gravity: EtatGravity | null = null;
  let favori: boolean | null = null;
  // Le nombre écrit dans la pastille du bouton, le même que le compteur de la barre (06/12).
  let nbSoleils = 0;
  if (user && !chezSoi) {
    if (ouverture) gravity = { etat: "ouvert", le: ouverture.ouvert_le };
    // Ouvert à tous : pas de bouton, un soleil y serait dépensé pour rien.
    else if (!ouvertATous) {
      // Le soleil du jour d'abord (adhérent), puis le Pack Soleils (16/11).
      const [{ data: dispo }, { data: restants }] = await Promise.all([
        adherent === true ? supabase.rpc("gravity_du_jour_disponible") : Promise.resolve({ data: false }),
        supabase.rpc("soleils_pack_restants"),
      ]);
      nbSoleils = (dispo === true ? 1 : 0) + ((restants as number | null) ?? 0);
      if (dispo === true) gravity = { etat: "disponible" };
      else if ((restants ?? 0) > 0) gravity = { etat: "pack", restants: restants as number };
      else gravity = adherent === true ? { etat: "utilise" } : { etat: "sans_adhesion" };
    }
    if (adherent === true) {
      const { data: f } = await supabase.from("favoris").select("project_id").eq("profile_id", user.id).eq("project_id", id).maybeSingle();
      favori = !!f;
    }
  }
  // Chaque membre de l'équipe a son enveloppe (14/10, Sarah : tous les
  // talents sont contactables), dans le panneau de sa biographie, à côté du
  // drapeau. Le porteur par le projet, les autres par leur profil. Pas pour
  // soi-même. Messagerie fermée (08/10) : l'enveloppe est barrée.
  const fermees = new Map<string, string>();
  if (!restreint && user) {
    const ids = equipe.map((m) => m.profileId).filter((x): x is string => !!x && x !== user.id);
    const reponses = await Promise.all(ids.map((uid) => supabase.rpc("messagerie_fermee", { uid })));
    const idsFermes = ids.filter((_, i) => reponses[i].data === true);
    if (idsFermes.length) {
      const { data: prenoms } = await clientProfils(supabase).from("profiles").select("id, first_name").in("id", idsFermes);
      for (const pr of prenoms ?? []) {
        fermees.set(pr.id as string, `${(pr.first_name as string | null) ?? "Ce talent"} est indisponible.`);
      }
    }
  }
  for (const m of equipe) {
    if (m.enAttente || !m.profileId || m.profileId === user?.id) continue;
    // Sur la page CinéCrush, pas d'enveloppe pour qui ne peut pas écrire.
    if (pourCinecrush && restreint) continue;
    const cible = m.cle === project.owner_id ? `projet=${project.id}` : `membre=${m.profileId}`;
    m.contact = {
      href: user ? `/mes-messages/nouveau?${cible}` : `/connexion?next=/projet/${project.id}`,
      // Un projet ouvert avec un soleil laisse écrire à toute son équipe,
      // même sans adhésion (11/12, Sarah : « À toute l'équipe » ; la base le
      // permet depuis 0386, comme le profil de chaque talent).
      adhesionRequise: restreint,
      // Adhérent qui n'a pas ouvert le projet : la bulle parle du Gravity, pas de l'adhésion.
      gravityRequis: restreint && adherent === true,
      indisponible: fermees.get(m.profileId),
    };
  }

  // Le ComedyPitch (13/11) : quels personnages en attendent un, qui peut en
  // déposer, qui les regarde — règles dans src/lib/comedypitch.ts.
  // Fermés aux CinéFans (30/12/2026, Sarah : « on garde fermé aux cinéfans »,
  // « J'ai une réserve. Peut-être plus tard ») : un comédien ou un compositeur
  // dépose pour être vu des professionnels, pas du public qui vote. Avant, le
  // CinéCrush de la semaine les montrait à tout membre connecté.
  const { data: quiRegarde } = user
    ? await supabase.from("profiles").select("category").eq("id", user.id).maybeSingle<{ category: string | null }>()
    : { data: null };
  const cinefanQuiRegarde = quiRegarde?.category === "cinephile" && estAdmin !== true && !isOwner && !dansEquipe;
  const voitComedyPitchs = !!user && !cinefanQuiRegarde && (!restreint || reglesComedy.cinecrush);
  // L'auteur et son équipe ne regardent les ComedyPitchs qu'avec une adhésion
  // active (21/12, Sarah : tous les personnages en reçoivent, « c'est l'auteur
  // non adhérent qui ne pourrait pas le voir »). Sans elle, l'auteur lit
  // l'annonce, sans la vidéo. Le MusicPitch n'a pas changé.
  const comedyFermeSansAdhesion =
    (isOwner || dansEquipe) && estAdmin !== true && adherent !== true && !ouverture && !reglesComedy.cinecrush;
  const comedyDuProjet = voitComedyPitchs && user ? await comedypitchsDuProjet(project.id, user.id) : [];
  const comedyEnLigne = comedyFermeSansAdhesion ? [] : comedyDuProjet;
  let comedienPeutDeposer = false;
  if (user && service && reglesComedy.accepte && (ouverture || ouvertATous || reglesComedy.cinecrush)) {
    // Seulement qui a coché le métier « Comédien » (règle rétablie le 24/11, Sarah).
    comedienPeutDeposer = await aCocheLeMetier(service, user.id, "comedien");
  }
  // Pour l'auteur : les ComedyPitchs mis en ligne qu'il n'a pas encore vus.
  // Arriver sur le personnage par « Le regarder » les marque comme vus.
  let nouveauxComedyPitchs: { id: string; personnageId: string; prenom: string }[] = [];
  if (isOwner && service) {
    const { data: nonVus } = await service
      .from("videopitch_depots")
      .select("id, personnage_id")
      .eq("project_id", project.id)
      .eq("genre", "comedypitch")
      .eq("etat", "valide")
      .is("vu_par_auteur_le", null)
      .returns<{ id: string; personnage_id: string }[]>();
    // Sans adhésion, rien n'est regardé : l'annonce reste.
    const regardes = comedyFermeSansAdhesion ? [] : (nonVus ?? []).filter((d) => d.personnage_id === personnage);
    if (regardes.length) {
      await service.from("videopitch_depots").update({ vu_par_auteur_le: new Date().toISOString() }).in("id", regardes.map((d) => d.id));
    }
    nouveauxComedyPitchs = (nonVus ?? [])
      .filter((d) => comedyFermeSansAdhesion || d.personnage_id !== personnage)
      .map((d) => ({ id: d.id, personnageId: d.personnage_id, prenom: comedyDuProjet.find((v) => v.id === d.id)?.prenom ?? "" }));
  }

  // Le MusicPitch (23/11, 0323) : mêmes regards que le ComedyPitch ; le
  // bouton de dépôt selon src/lib/musicpitch.ts (qui a coché « Compositeur »,
  // 24/11). L'auteur est prévenu une fois, sur sa fiche.
  const musicEnLigne = voitComedyPitchs && user ? await musicpitchsDuProjet(project.id, user.id) : [];
  const deposerMusicPitch =
    user && (await peutDeposerMusicPitch(supabase, user.id, estAdmin === true, project.id)) ? `/projet/${project.id}/musicpitch` : null;
  let nouveauxMusicPitchs: { id: string; prenom: string }[] = [];
  if (isOwner && service) {
    const { data: nonEcoutes } = await service
      .from("videopitch_depots")
      .select("id")
      .eq("project_id", project.id)
      .eq("genre", "musicpitch")
      .eq("etat", "valide")
      .is("vu_par_auteur_le", null)
      .returns<{ id: string }[]>();
    if (nonEcoutes?.length) {
      await service.from("videopitch_depots").update({ vu_par_auteur_le: new Date().toISOString() }).in("id", nonEcoutes.map((d) => d.id));
      nouveauxMusicPitchs = nonEcoutes.map((d) => ({ id: d.id, prenom: musicEnLigne.find((m) => m.id === d.id)?.prenom ?? "" }));
    }
  }

  // La phrase d'encouragement des lecteurs, pour un projet labellisé.
  const { data: avisWfg } = await supabase.rpc("avis_wfg_projet", { p_project_id: id });

  // Les photos de l'équipe, pour le côté « L'auteur » du cadre.
  const idsEquipe = equipe.map((m) => m.profileId).filter((x): x is string => !!x);
  if (idsEquipe.length) {
    const { data: photos } = await clientProfils(supabase)
      .from("profiles")
      .select("id, avatar_url, country")
      .in("id", idsEquipe);
    const parId = new Map(
      (photos ?? []).map((ph) => [
        ph.id as string,
        ph as { avatar_url: string | null; country: string | null },
      ]),
    );
    for (const m of equipe) {
      const fiche = m.profileId ? parId.get(m.profileId) : undefined;
      const photo = fiche?.avatar_url ?? null;
      m.photo = voile && photo ? `/api/talents/photo?id=${m.profileId}` : photoNette(photo);
      // Où la personne vit (12/10, Sarah) : drapeau + « Afrique du Sud »,
      // pour qu'un crédit dépensé pour écrire le soit en connaissance de
      // cause. Le pays du profil est celui où l'on vit, pas l'origine. Sans
      // la ville (14/10, Sarah : « pas nécessaire »).
      const code = fiche?.country?.trim().toLowerCase() ?? "";
      const pays = /^[a-z]{2}$/.test(code) ? nomDuPays(code) : null;
      m.lieu = pays ? { code, texte: pays } : null;
    }
    // Les langues parlées, sous le métier (12/10, Sarah) : pour ne pas
    // écrire en anglais à un auteur qui ne le parle pas. Dans l'ordre de la
    // liste du profil (français, anglais, espagnol…).
    const { data: languesBrut } = await supabase
      .from("profile_languages")
      .select("profile_id, langue:languages(label_fr, position)")
      .in("profile_id", idsEquipe);
    const languesPar = new Map<string, { label_fr: string; position: number }[]>();
    for (const l of (languesBrut ?? []) as unknown as {
      profile_id: string;
      langue: { label_fr: string; position: number } | null;
    }[]) {
      if (!l.langue) continue;
      languesPar.set(l.profile_id, [...(languesPar.get(l.profile_id) ?? []), l.langue]);
    }
    for (const m of equipe) {
      const noms = (m.profileId ? (languesPar.get(m.profileId) ?? []) : [])
        .sort((x, y) => x.position - y.position)
        .map((l, i) => (i === 0 ? l.label_fr : l.label_fr.toLowerCase()));
      m.langues = noms.length ? noms.join(", ") : null;
    }
    // Biographie et site, dépliés au clic sur le portrait (03/10, décision
    // de Sarah) : pour l'administration, le membre lui-même, l'équipe et les
    // adhérents — jamais pour qui n'a pas d'adhésion, dont la base n'est
    // même pas interrogée.
    if (!voile) {
      const { data: details } = await clientProfils(supabase)
        .from("profiles")
        .select("id, biofilmo, website")
        .in("id", idsEquipe);
      const parIdDetail = new Map(
        (details ?? []).map((d) => [d.id as string, d as { biofilmo: string | null; website: string | null }]),
      );
      for (const m of equipe) {
        const d = m.profileId ? parIdDetail.get(m.profileId) : null;
        // Pour l'administration, le portrait mène tout droit au profil du
        // membre (06/11, Sarah : y poser un téléphone sans se mettre à sa
        // place) ; la biographie se lit là-bas.
        if (!m.enAttente && m.profileId && estAdmin !== true) {
          m.deplie = true;
          m.bio = d?.biofilmo ?? null;
          m.site = d?.website ?? null;
        }
      }
    }
  }
  if (voile) {
    for (const m of equipe) {
      m.nom = "";
      m.profileId = null;
    }
  }

  // Les StoryPitchs sont dans une table à part, sous verrou (migration
  // 0125) : la base ne les rend qu'à l'auteur, son équipe, l'administration
  // et les adhérents. Pour les autres, rien ne revient.
  const { data: videopitch } = await supabase
    .from("project_videopitchs")
    .select("videopitch_fr, videopitch_en")
    .eq("project_id", id)
    .maybeSingle<{ videopitch_fr: string | null; videopitch_en: string | null }>();

  // Les sous-genres (04/11), écrits après la famille sous le titre.
  const { data: sousGenres } = await supabase
    .from("project_sous_genres")
    .select("sous_genre:sous_genres(label_fr)")
    .eq("project_id", project.id)
    .order("position")
    .returns<{ sous_genre: { label_fr: string } | null }[]>();
  const { data: motsCles } = await supabase
    .from("project_keywords")
    .select("source, decor, keyword:keywords(label_fr, label_en)")
    .eq("project_id", id)
    .returns<{ source: string | null; decor: boolean | null; keyword: { label_fr: string; label_en: string | null } | null }[]>();
  // Globe sur l'anglais : les mots-clés traduits s'écrivent en anglais (08/11).
  const enAnglais = langueDuCookie((await cookies()).get("googtrans")?.value) === "en";

  // Les décors et lieux choisis par l'auteur (01/01/2027, Sarah).
  const decorsTambour = (motsCles ?? [])
    .filter((m) => m.decor && m.keyword)
    .map((m) => (enAnglais && m.keyword!.label_en) || m.keyword!.label_fr)
    .sort((a, b) => a.localeCompare(b, "fr"));
  const AUPRES: Record<string, string> = { partenaires: "Partenaires privés", regions: "Régions", cinefans: "CinéFans" };
  const decorsAupres = (project.decors_recherche ?? []).map((v) => AUPRES[v]).filter(Boolean);
  // Les lieux proposés et validés par l'auteur (« Pour que la proposition s'affiche, l'auteur doit la valider »).
  const lieuxValides = (await propositionsDuProjet(supabase, id, ["valide"])).map((p) => p.lieu);

  // Le match du projet (23/11). L'auteur l'a sous les yeux : la pastille s'éteint.
  const match = isOwner || estAdmin ? await chargerMatch(supabase, id) : null;
  // Les films ou séries proches cités par l'auteur (23/11, Sarah) : montrés
  // aux membres adhérents, au porteur et à l'administration — la base fait
  // respecter la règle (0321).
  const { data: filmsProchesBruts } =
    isOwner || estAdmin === true || adherent === true || ouvertATous
      ? await supabase.rpc("films_proches_de_la_fiche", { p_project: id })
      : { data: null };
  let filmsSansAffiche = (filmsProchesBruts ?? []) as { titre: string; annee: number | null; realisateur: string | null }[];
  // Sur la page CinéCrush, les inspirations se lisent sans adhésion (27/12) :
  // la base ne les rend qu'aux adhérents, c'est donc le serveur qui les lit.
  if (pourCinecrush && !filmsProchesBruts && service) {
    const { data: cites } = await service
      .from("projet_films_proches")
      .select("titre, film:films_cnc(annee_sortie, annee_agrement, realisateur)")
      .eq("project_id", id)
      .order("created_at")
      .returns<{ titre: string; film: { annee_sortie: number | null; annee_agrement: number | null; realisateur: string | null } | null }[]>();
    filmsSansAffiche = (cites ?? []).map((c) => ({
      titre: c.titre,
      annee: c.film?.annee_sortie ?? c.film?.annee_agrement ?? null,
      realisateur: c.film?.realisateur ?? null,
    }));
  }
  // L'affiche de chaque film reconnu (07/12, Sarah : « Ils sont connus »).
  const lecteurFilms = filmsSansAffiche.length ? createAdminClient() : null;
  const reconnus = lecteurFilms ? await filmsCitesReconnus(lecteurFilms, id) : [];
  const filmsProches = filmsSansAffiche.map((f) => {
    const n = reconnus.findIndex((r) => r.titre === f.titre && r.filmId != null);
    return { ...f, affiche: n >= 0 ? `/api/films/affiche-inspiration?projet=${id}&n=${n}` : null };
  });
  if (isOwner && match?.nouveau) await supabase.rpc("match_vu", { p_project: id });

  const personnagesTambour: PersonnageCadre[] = ordonnerPersonnages(characters ?? []).map((c) => ({
          id: c.id,
          nom: c.name,
          portrait: c.photo_path ? (urls.get(c.photo_path) ?? null) : null,
          cadrage: `${c.photo_x}% ${c.photo_y}%`,
          proposee: c.photo_proposee && Boolean(c.photo_path),
          principal: c.character_type === "principal",
          infos: [
            PERSONNAGE_LISIBLE[c.character_type ?? ""],
            PERSONNAGE_LISIBLE[c.gender ?? ""],
            PERSONNAGE_LISIBLE[c.age_range ?? ""],
          ]
            .filter(Boolean)
            .join(" · "),
          bio: c.biography,
          niveau: niveauDuPersonnage(c),
          comedypitch: (() => {
            const attend = reglesComedy.accepte && assezDecrit(c.biography, reglesComedy.cinecrush);
            return {
              attend,
              pasAssez: comedienPeutDeposer && reglesComedy.accepte && !attend,
              deposer: estAdmin === true || (comedienPeutDeposer && attend) ? `/projet/${project.id}/comedypitch/${c.id}` : null,
              videos: comedyEnLigne
                .filter((v) => v.personnageId === c.id)
                .map((v) => ({ id: v.id, prenom: v.prenom, vimeoId: v.vimeoId, etoiles: v.etoiles, donnee: v.donnee, peutEtoiler: v.comedienId !== user?.id })),
            };
          })(),
        }));
  const moodboardTambour = moodboard.map((m) => urls.get(m.storage_path)).filter((u): u is string => Boolean(u));
  const videopitchTambour =
          // Pendant sa semaine de CinéCrush, le StoryPitch s'ouvre à tous (13/11,
          // Sarah : le comédien doit savoir de quelle histoire il s'agit).
          (!restreint || reglesComedy.cinecrush || pourCinecrush) && videopitchVisible && (videopitch?.videopitch_fr || videopitch?.videopitch_en)
            ? { fr: videopitch.videopitch_fr, en: videopitch.videopitch_en, titre: project.title }
            : undefined
        ;
  const bandeAnnonceTambour = project.bandeau === "tourne" ? lecteurBandeAnnonce(project.trailer_url) : null;

  // Les repères sous le titre, sur une seule ligne : genre, format, langue,
  // budget, audience, puis, pour l'admin seulement, les mots-clés — écrits
  // comme du texte, pas en boutons : ils ne sont pas cliquables. Un mot-clé
  // qui répète le genre (« drame ») n'est pas écrit deux fois.
  const lesReperes = (() => {
          const reperes = [
            project.genre?.label_fr,
            ...(sousGenres ?? []).map((s) => s.sous_genre?.label_fr),
            // Fiction et prise de vues réelles vont de soi : seuls les autres choix s'écrivent.
            project.postures?.includes("documentaire") ? "Documentaire" : null,
            project.techniques?.includes("animation") ? "Animation" : null,
            project.techniques?.includes("contenu_ia") ? "Contenu IA" : null,
            project.techniques?.includes("medias_mixtes") ? "Contenus hybrides" : null,
            project.techniques?.includes("formats_immersifs") ? "Formats immersifs (360/VR)" : null,
            FORMATS_LISIBLES[project.format ?? ""] ?? project.format,
            nomDeLangue(project.language),
            // Pas de budget ni d'audience pour un court métrage (27/09).
            !SANS_BUDGET_NI_AUDIENCE.includes(project.format ?? "") && project.budget_range ? BUDGET_LISIBLE[project.budget_range] : null,
            !SANS_BUDGET_NI_AUDIENCE.includes(project.format ?? "") && project.target_audience ? AUDIENCE_LISIBLE[project.target_audience] : null,
            // L'avancement du projet, repris de WFG 1 (07/12).
            AVANCEMENTS.find((x) => x.value === project.progress_stage)?.label,
          ].filter((x): x is string => Boolean(x));
          // Les mots-clés servent à la recherche, en coulisse : seule
          // l'admin les voit tous ici, pour comprendre pourquoi un projet
          // sort dans une recherche (01/10). L'auteur voit les siens, ceux
          // qu'il a choisis sous la logline (07/11, Sarah).
          if (!estAdmin && !isOwner) return reperes.join(" · ");
          const deja = new Set(reperes.map((r) => r.toLowerCase()));
          const mots = (motsCles ?? [])
            .filter((m) => estAdmin || m.source === "demande_auteur")
            .filter((m) => m.keyword && !deja.has(m.keyword.label_fr.toLowerCase()))
            .map((m) => (enAnglais && m.keyword!.label_en) || m.keyword!.label_fr);
          // Venue d'une recherche, l'admin voit en rouge le mot-clé qui a
          // fait sortir le projet (02/11, Sarah).
          return [...reperes, ...mots].map((x, i) => (
            <span key={i}>
              {i > 0 && " · "}
              <Surligne texte={x} mots={motsCherches} />
            </span>
          ));
        })();

  // Pour la page CinéCrush : les cartes des personnages et des films d'inspiration.
  if (pourCinecrush) {
    // Les deux boutons de dépôt sous les personnages (maquette de Sarah,
    // 30/12/2026). Le ComedyPitch se dépose pour UN personnage : avec un seul
    // personnage qui en attend, le bouton y mène tout droit ; avec plusieurs,
    // il ouvre la fiche du projet sur le premier, où l'on choisit.
    const attendent = personnagesTambour.filter((x) => x.comedypitch?.deposer);
    const deposerComedyPitch =
      attendent.length === 1
        ? attendent[0].comedypitch!.deposer
        : attendent.length > 1
          ? `/projet/${project.id}?personnage=${attendent[0].id}`
          : null;
    return (
      <>
        <CartesProjet
          projetId={project.id}
          personnages={personnagesTambour}
          films={filmsProches}
          // Les décors sur la page du CinéCrush (02/01/2027, Sarah : « Il suffit d'ajouter
          // les décors », le CinéFan n'a pas à ouvrir la fiche du projet pour en proposer un).
          decors={
            (decorsTambour.length > 0 || lieuxValides.length > 0 || decorsAupres.length > 0 || (user && !isOwner)) && (
              <div className={tambourStyles.decors} style={{ margin: "0 auto", maxHeight: "none", overflow: "visible" }}>
                {decorsTambour.length > 0 && (
                  <ul>
                    {decorsTambour.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                )}
                {lieuxValides.length > 0 && (
                  <div className={tambourStyles.lieux}>
                    {lieuxValides.map((l) => (
                      <Link key={l.id} href={`/lieux/${l.id}`} className={tambourStyles.lieu}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {l.photo ? <img src={l.photo} alt="" /> : <span />}
                        <strong>{l.nom}</strong>
                        <small>
                          {l.ville} · {l.badge}
                        </small>
                      </Link>
                    ))}
                  </div>
                )}
                {lieuxValides.length > 0 && <p>Ces décors ont été validés par l&apos;auteur pour le projet.</p>}
                {decorsAupres.length > 0 && <p>Je cherche des décors auprès de : {decorsAupres.join(" · ")}</p>}
                {user && !isOwner && (
                  <Link href={`/lieux?projet=${project.id}`} className={tambourStyles.proposerDecor}>
                    Proposer un décor
                  </Link>
                )}
              </div>
            )
          }
          sousPersonnages={
            (deposerComedyPitch || deposerMusicPitch) && (
              <div className={comedyStyles.depots}>
                <div>
                  {deposerComedyPitch && (
                    <Link href={deposerComedyPitch} className={comedyStyles.deposer}>
                      Déposer mon ComedyPitch
                    </Link>
                  )}
                  {deposerMusicPitch && (
                    <Link href={deposerMusicPitch} className={comedyStyles.deposer}>
                      Déposer mon MusicPitch
                    </Link>
                  )}
                </div>
                {/* Le « ? » dit qui voit le dépôt (30/12, phrase validée par
                    Sarah : « Oui, pose-les ») — fermé aux CinéFans. */}
                <Explication repliee devant="Selon ton profil talent · Comédien et/ou compositeur">
                  <p>
                    Ton ComedyPitch ou ton MusicPitch est vu par les talents de WeFilmGood : auteurs, réalisateurs,
                    producteurs, comédiens, compositeurs. Les CinéFans ne le voient pas.
                  </p>
                </Explication>
              </div>
            )
          }
        />
        {musicEnLigne.length > 0 && (
          <div id="musicpitch" className={comedyStyles.musicpitch}>
            <BlocMusicPitch
              sons={musicEnLigne.map((m) => ({
                id: m.id,
                prenom: m.prenom,
                url: m.url,
                photo: m.avatar ? (voile ? `/api/talents/photo?id=${m.compositeurId}` : photoNette(m.avatar)) : null,
                duree: m.duree,
                profil: `/membres/${m.compositeurId}`,
                etoiles: m.etoiles,
                donnee: m.donnee,
                peutEtoiler: m.compositeurId !== user?.id,
              }))}
              deposer={null}
              tournant
            />
          </div>
        )}
      </>
    );
  }

  return (
    <PageShell>
      {/* La couverture (06/12, Sarah, maquette « Devadasi en orbite ») : l'image
          en grand, titre et label, repères, tagline, partenariats, soleil et cœur. */}
      {/* Le tambour (06/12, Sarah) : Logline, StoryPitch, Personnages, Mon équipe,
          Moodboard, Inspirations — une ligne à la fois, son contenu au-dessus. */}
      <TambourProjet
        admin={estAdmin === true ? { projetId: project.id } : null}
        logline={project.logline}
        synopsis={project.synopsis}
        mots={motsCherches}
        avis={(avisWfg as string | null) ?? null}
        videopitch={videopitchTambour}
        bandeAnnonce={bandeAnnonceTambour}
        langueProjet={project.language}
        personnages={personnagesTambour}
        personnageOuvert={personnage ?? null}
        equipe={equipe}
        porteur={project.owner_id}
        moodboard={moodboardTambour}
        inspirations={filmsProches}
        decors={decorsTambour}
        decorsAupres={decorsAupres}
        lieux={lieuxValides}
        proposerDecor={user && !isOwner ? `/lieux?projet=${project.id}` : null}
        autresProjets={await autresProjetsDuPorteur(clientCartes(supabase), project.owner_id, project.id)}
        image={urlVignette}
        titre={<Surligne texte={project.title} mots={motsCherches} />}
        titreBrut={project.title}
        reperes={lesReperes}
        tagline={project.tagline ? <Surligne texte={project.tagline} mots={motsCherches} /> : null}
        bandeau={project.bandeau}
        apresTitre={
          project.status === "labellise" ? (
            // Comme le © d'un copyright : le label, en exposant du titre.
            <span className={labelStyles.exposant}>
              <LabelWFG hauteur={30} sansFond />
            </span>
          ) : undefined
        }
        extras={
              <ContenuCouverture
            projetId={project.id}
            sous={
              <>
                {/* Un projet renommé garde son titre d'origine (01/11, Sarah). */}
                {project.ancien_titre && <p className={couvStyles.sous}>Ancien titre : {project.ancien_titre}</p>}
                {ouvertureFiche?.comptee && typeof ouvertureFiche.jour === "number" && (
                  <div className={couvStyles.sous}>
                    {ouvertureFiche.jour} / {ouvertureFiche.limite_jour} nouvelles fiches ouvertes aujourd&apos;hui
                    <PourquoiLePlafond />
                  </div>
                )}
                {typeof nbVues === "number" && (
                  <p className={couvStyles.sous}>
                    {nbVues} vue{nbVues > 1 ? "s" : ""}
                  </p>
                )}
              </>
            }
            partenariats={<LignePartenariats libelles={(selections ?? []).map((x) => x.libelle)} />}
            soleil={gravity ? { gravity, nombre: nbSoleils } : null}
            adherent={adherent === true}
            favori={favori}
          />
        }
      />
      {enregistre && <BandeauEnregistre />}
      {message === "envoye" && <p className={profilStyles.ok}>Message envoyé.</p>}

      {/* Raccourcis de l'administration (30/10, Sarah) : corriger la fiche
          d'un membre depuis la Galaxie, sans passer par l'admin. Les blocs
          de saisie s'ouvrent pour l'administration (chargerProjetAModifier). */}
      {estAdmin === true && !isOwner && (
        <div className={presentation.barreAdmin}>
          <span>Admin :</span>
          {/* La fiche se remplit sur « Mes projets », en une seule page (04/12) : un seul
              raccourci, « La fiche » (05/12, Sarah : « il n'y a plus que la fiche »). */}
          <Link href={`/mes-projets?projet=${project.id}`}>La fiche</Link>
          <form action={prendreLaPlace}>
            <input type="hidden" name="profile_id" value={project.owner_id} />
            <input type="hidden" name="retour" value={`/projet/${project.id}`} />
            <button type="submit">Se mettre à la place de l&apos;auteur</button>
          </form>
          <Link href={`/membres/${project.owner_id}`}>Profil de l&apos;auteur</Link>
          {/* La date de dépôt sur WFG 1 (0404), devant le scénario (11/12, Sarah). */}
          {deposeWfg1Le && (
            <span>
              Déposé sur WFG 1 le{" "}
              {new Date(deposeWfg1Le).toLocaleDateString("fr-FR", {
                timeZone: "Europe/Paris",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
          )}
          {urlScenario && (
            <a href={urlScenario} target="_blank" rel="noopener noreferrer" className={presentation.telechargerScenario}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                <path d="M14 2v6h6" />
                <path d="M12 18v-6" />
                <path d="m9 15 3 3 3-3" />
              </svg>
              Ouvrir le scénario
            </a>
          )}
          {documentsJoints.map((d) => (
            <a key={d.id} href={d.url ?? "#"} target="_blank" rel="noopener noreferrer" className={presentation.telechargerScenario}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                <path d="M14 2v6h6" />
                <path d="M12 18v-6" />
                <path d="m9 15 3 3 3-3" />
              </svg>
              {d.nom}
            </a>
          ))}
        </div>
      )}

      {nouveauxComedyPitchs.map((n) => (
        <p key={n.id} className={formStyles.hint} style={{ color: "inherit" }}>
          {n.prenom} a déposé un ComedyPitch pour ton personnage {(characters ?? []).find((c) => c.id === n.personnageId)?.name ?? ""}.{" "}
          {comedyFermeSansAdhesion ? (
            // Même libellé que sur Mes messages (Sarah, 21/12).
            <Link href="/adhesion">Active ton adhésion</Link>
          ) : (
            <Link href={`/projet/${project.id}?personnage=${n.personnageId}#personnages`}>Le regarder</Link>
          )}
        </p>
      ))}
      {nouveauxMusicPitchs.map((n) => (
        <p key={n.id} className={formStyles.hint} style={{ color: "inherit" }}>
          {n.prenom} a déposé un MusicPitch pour ton projet. <a href="#musicpitch">L&apos;écouter</a>
        </p>
      ))}
      {(musicEnLigne.length > 0 || deposerMusicPitch) && (
        <div id="musicpitch" className={comedyStyles.musicpitch}>
          <BlocMusicPitch
            sons={musicEnLigne.map((m) => ({
              id: m.id,
              prenom: m.prenom,
              url: m.url,
              // Comme pour l'équipe : la photo reste floutée tant que la fiche est restreinte.
              photo: m.avatar ? (restreint ? `/api/talents/photo?id=${m.compositeurId}` : photoNette(m.avatar)) : null,
              duree: m.duree,
              profil: `/membres/${m.compositeurId}`,
              etoiles: m.etoiles,
              donnee: m.donnee,
              peutEtoiler: m.compositeurId !== user?.id,
            }))}
            deposer={deposerMusicPitch}
            tournant
          />
        </div>
      )}
      {(isOwner || estAdmin) && <AjouterUnTalent projectId={id} />}
      {/* Le match du projet (23/11) : vu de l'auteur seul (et de l'administration). */}
      {match && <CarteMatch themes={match.themes} seuil={match.seuil} match={match} />}

      {/* Sous le cadre : les prix — puis les sélections et comédiens repris
          de WFG 1, en petit (28/09 : page allégée à la demande de Sarah).
          Les partenariats, eux, sont sous le titre (14/10). */}
      {(() => {
        const selectionsMaison = (selections ?? []).filter((x) => !estPartenaire(x.libelle));
        if (!project.has_awards && selectionsMaison.length === 0) return null;
        return (
          <p className={presentation.prix}>
            <strong>Projet primé</strong>
            {selectionsMaison.map((x) => (
              <span key={x.libelle} style={{ display: "block" }}>
                <LibelleSelection libelle={x.libelle} />
              </span>
            ))}
            {project.awards_detail}
          </p>
        );
      })()}
      {(comediens ?? []).length > 0 && (
        <p className={formStyles.hint} style={{ marginTop: 12 }}>
          {(comediens ?? []).length > 0 && (
            <>Comédien·ne·s envisagé·e·s : {(comediens ?? []).map((c) => c.libelle).join(" · ")}</>
          )}
        </p>
      )}


      {/* « Analyse du projet » (10/11, Sarah) : une seule zone sous le cadre
          qui suit le projet du dépôt à l'analyse, et porte le bouton vers
          les analyses quand elles sont là — à la place du bouton
          « Fiches de lecture » isolé d'avant (26/09). L'auteur et
          l'administration seulement. Une fiche héritée de WFG 1 sans suivi
          de lecture s'affiche directement « Analyse disponible ». */}
      {/* Les archives de la Maison (Cannes 2016…) comptent pour
          l'administration seulement : elles sont dans la même page, sous
          « ARCHIVE », jamais montrées à l'auteur (31/10, Sarah). */}
      {(isOwner || estAdmin) &&
        (() => {
          const nombre = fiches.length + nbArchives;
          if (!etatLecture && nombre === 0) return null;
          return (
            <EtatDeLecture
              etat={etatLecture?.etat ?? "disponible"}
              deposeLe={etatLecture?.depose_le ?? null}
              analyses={
                nombre > 0
                  ? { href: `/projet/${project.id}/fiches${q ? `?q=${encodeURIComponent(q)}` : ""}`, nombre }
                  : null
              }
            />
          );
        })()}

      {/* Le cadre « Fiche remplie à N % » et ses trois blocs sont retirés
          (04/12, Sarah : « Oui, retire-le ») : la fiche se remplit sur
          « Mes projets », qui a sa jauge ; le point rouge de la barre signale
          une fiche incomplète. */}


      {isOwner && (
        <>
          {/* Qui voit le StoryPitch (27/09) : réservé aux porteurs adhérents ;
              pour les autres, le bloc n'apparaît pas du tout. */}
          {porteurAdherent && (
            <>
              <h2 style={{ marginTop: 40, fontWeight: 600, fontSize: 15 }}>
                Qui peut voir ton StoryPitch
              </h2>
              <p className={formStyles.hint}>
                Par défaut, ton StoryPitch est visible de tous les membres. Tu peux le
                réserver à certains talents en décochant les autres. Ta fiche projet reste
                visible de tous car elle contient très peu d&apos;informations.
              </p>
              <form action={choisirVisibilite} style={{ marginTop: 12 }}>
                <input type="hidden" name="project_id" value={project.id} />
                <div
                  style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "6px 16px" }}
                >
                  {(metiers ?? []).map((m) => (
                    <label key={m.slug} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                      <input
                        type="checkbox"
                        name="metier"
                        value={m.slug}
                        defaultChecked={!project.visible_pour || project.visible_pour.includes(m.slug)}
                      />
                      {m.label_fr}
                    </label>
                  ))}
                </div>
                <button type="submit" className={formStyles.submit} style={{ marginTop: 14 }}>
                  Enregistrer
                </button>
              </form>
            </>
          )}

          <h2 style={{ marginTop: 40, fontWeight: 600, fontSize: 15 }}>
            Partager ce projet
          </h2>
          <p className={formStyles.hint}>
            {project.share_code
              ? "Toute personne disposant de ce lien peut consulter la fiche, sans avoir de compte, et le transmettre à son tour. Le scénario, lui, reste inaccessible. Tu peux désactiver ce lien à tout moment : il cesse alors définitivement de fonctionner, y compris chez ceux à qui il a été transféré."
              : "Crée un lien à envoyer à un producteur. Il ouvre une page de présentation de ton projet — avec le label WeFilmGood s'il est labellisé. Tu pourras le désactiver quand tu voudras."}
          </p>

          {project.share_code && (
            <>
              <PartageProjet url={`${origine}/p/${project.share_code}`} clair />
              {/* La carte postale (03/12, Sarah) : envoyer le lien par email sans sortir du site. */}
              <CartePostale
                projectId={project.id}
                titre={project.title}
                image={urlVignette}
                adresseReponse={user.email && !estAdresseFictive(user.email) ? user.email : ""}
                action={envoyerLaCarte}
              />
            </>
          )}

          <form action={setShareLink} style={{ marginTop: 16 }}>
            <input type="hidden" name="project_id" value={project.id} />
            <input type="hidden" name="actif" value={project.share_code ? "0" : "1"} />
            <button type="submit" className={formStyles.submit}>
              {project.share_code ? "Désactiver ce lien" : "Créer un lien de partage"}
            </button>
          </form>

        </>
      )}

    </PageShell>
  );
}

