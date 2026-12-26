import Link from "next/link";
import Pagination from "@/components/Pagination";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import NavAdmin from "../NavAdmin";
import formStyles from "@/components/form.module.css";
import { createClient } from "@/lib/supabase/server";
import adminStyles from "../admin.module.css";
import { prendreLaPlace } from "../profils/prise-de-place";
import styles from "./page.module.css";
import CasesAffichage from "./CasesAffichage";
import AnciensLecteurs from "./AnciensLecteurs";
import Etoiles from "@/components/Etoiles";
import { NOTES_SATISFACTION, noteRetenue } from "@/lib/satisfaction";
import FiltresAuto from "./FiltresAuto";
import FormatsLecteur from "./FormatsLecteur";
import DisponibiliteLecteur from "./DisponibiliteLecteur";
import AdhesionMembre from "./AdhesionMembre";
import BoutonValidation from "./BoutonValidation";
import CategorieMembre from "./CategorieMembre";
import ChangerAdresseMembre from "./ChangerAdresseMembre";
import ControleNom from "./ControleNom";
import DeverrouillerCineMatch from "./DeverrouillerCineMatch";
import SupprimerMembre from "./SupprimerMembre";
import LienScenario from "../LienScenario";
import { createAdminClient } from "@/lib/supabase/admin";
import { photoNette } from "@/lib/photo";
import { lienPdfAuLieuDe } from "@/lib/coffre";

type Membre = {
  profile_id: string;
  full_name: string | null;
  email: string | null;
  category: string | null;
  role_wfg1: string | null;
  country: string | null;
  city: string | null;
  postal_code: string | null;
  avatar_url: string | null;
  website: string | null;
  biofilmo: string | null;
  validation_status: string;
  inscrit_le: string;
  adhesion: string | null;
  nb_projets: number;
  dernier_projet_annee: number | null;
  formats: string[] | null;
  derniere_activite: string | null;
  est_lecteur: boolean;
};

/* Les métiers : ceux de WFG 2 (roles) et les rôles repris de WFG 1, sous
   un même libellé. */
const METIERS: Record<string, string> = {
  auteur: "Auteur",
  author: "Auteur",
  scenariste: "Scénariste",
  producteur: "Producteur",
  producer: "Producteur",
  talent: "Talent",
  director: "Réalisateur",
  realisateur: "Réalisateur",
  actor: "Comédien",
  comedien: "Comédien",
  novelist: "Romancier",
  romancier: "Romancier / Écrivain",
  composer: "Compositeur",
  compositeur: "Compositeur",
  reader: "Lecteur",
  lecteur: "Lecteur",
  photodirector: "Directeur photo",
  directeur_photo: "Directeur photo",
  editor: "Monteur",
  monteur: "Monteur",
  theater: "Auteur de théâtre",
  auteur_theatre: "Dramaturge",
  comicbook: "Auteur de BD",
  auteur_bd: "Auteur BD",
  animator2d3d: "Animateur 2D/3D",
  animateur_2d_3d: "Animateur 2D/3D",
  soundengineer: "Sound designer",
  sound_designer: "Sound designer",
  hdecorator: "Chef décorateur",
  chef_decorateur: "Chef déco",
  sfxcreator: "Créateur SFX/IA",
  sfx_digitaux: "Créateur SFX/IA",
  distributeur: "Distributeur",
  institutional: "Institutionnel",
  cinefan: "Cinéphile",
  cinephile: "CinéFan",
  admin: "Administration",
};

const FORMATS: Record<string, string> = {
  long_metrage: "LM",
  court_metrage: "CM",
  serie: "Séries",
  immersif_360_vr: "VR/360",
};

const PROJETS_CHOIX: [string, string][] = [
  ["", "Peu importe le nombre"],
  ["0", "0 projet déposé"],
  ["1", "1 projet déposé"],
  ["2", "2 projets déposés"],
  ["3", "3 ou plus"],
];

const PAR_PAGE = 50;

const nomsDePays = new Intl.DisplayNames(["fr"], { type: "region" });
function nomDuPays(code: string | null) {
  if (!code) return "—";
  try {
    return nomsDePays.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** « · LM » à côté d'un titre ; rien si le format manque. */
const formatCourt = (f: string | null) =>
  f ? <span className={formStyles.hint}> · {FORMATS[f] ?? f}</span> : null;
/** « · masquée » : fiche retirée de la vue des membres par l'administration (11/10). */
const masquee = (d: string | null) =>
  d ? <span className={formStyles.hint} title="Masquée par l'administration"> · masquée</span> : null;

function metierDe(m: Membre) {
  const cle = m.category ?? m.role_wfg1;
  return cle ? (METIERS[cle] ?? cle) : "—";
}

const dateCourte = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—";

/**
 * L'écran des membres, reconstruit d'après celui de WFG 1 (26/09/2026) :
 * la liste de tous les comptes, avec les filtres que Sarah utilise pour
 * trier les talents — recherche, métier, format, année du dernier projet,
 * pays, adhésion, nombre de projets déposés — et, derrière « Affichage »,
 * les colonnes qu'on ajoute ou retire (profil étendu, biofilmo, date
 * d'inscription, dernière activité). Les compteurs d'alerte viendront
 * dans un second temps.
 */
/** Minuscules, sans accents, un seul espace entre les mots. */
function simplifier(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export default async function MembresPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");

  // L'API ne rend que 1 000 lignes par lecture : on lit tout, page par page
  // (le premier passage ne voyait que 1 000 membres sur 3 612).
  // Les pages sont lues ensemble et non l'une après l'autre (09/11) : avec
  // 14 641 membres, quinze lectures à la file prenaient 7 à 14 secondes, et
  // « Revenir à mon compte », qui arrive ici, semblait ne rien faire. Le
  // premier lot donne le total ; l'ordre fixe évite qu'un membre tombe entre
  // deux lots.
  const lireLot = (debut: number) =>
    supabase.rpc("admin_membres", {}, { count: "exact" }).order("profile_id").range(debut, debut + 999);
  const premier = await lireLot(0);
  const tous: Membre[] = [...((premier.data ?? []) as Membre[])];
  const debuts: number[] = [];
  for (let debut = 1000; debut < (premier.count ?? 0); debut += 1000) debuts.push(debut);
  for (const lot of await Promise.all(debuts.map(lireLot))) tous.push(...((lot.data ?? []) as Membre[]));

  // Les formats que chaque lecteur peut lire (27/09).
  const service = createAdminClient();
  const { data: profilsLecteur } = service
    ? await service.from("reader_profiles").select("profile_id, formats, availability_status")
    : { data: null };
  const lignesLecteur = (profilsLecteur ?? []) as {
    profile_id: string;
    formats: string[] | null;
    availability_status: string | null;
  }[];
  // Les adhésions offertes (montant 0, posées par l'administration, 16/11) :
  // pour le filtre « Adhésion offerte ».
  const { data: lignesOffertes } = service
    ? await service
        .from("memberships")
        .select("profile_id")
        .eq("status", "active")
        .eq("amount_cents", 0)
        .eq("payment_reference", "offerte")
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    : { data: null };
  const offertes = new Set(((lignesOffertes ?? []) as { profile_id: string }[]).map((r) => r.profile_id));
  // Les adhésions payées par le membre (22/12/2026, Sarah : « Il me faut un
  // moyen de trier les membres pour voir les adhésions ») : pour le filtre
  // « Adhésion payée », avec le jour du début et de la fin.
  const { data: lignesPayees } = service
    ? await service
        .from("memberships")
        .select("profile_id, started_at, expires_at")
        .eq("status", "active")
        .neq("payment_provider", "admin")
        .gt("amount_cents", 0)
    : { data: null };
  const payees = new Map(
    ((lignesPayees ?? []) as { profile_id: string; started_at: string | null; expires_at: string | null }[]).map((r) => [
      r.profile_id,
      r,
    ]),
  );
  // Les adhésions au mois dont un prélèvement a été refusé (21/11) : le
  // jour du refus, et l'arrêt 7 jours plus tard s'il n'est pas régularisé.
  const { data: lignesImpayes } = service
    ? await service
        .from("memberships")
        .select("profile_id, prelevement_refuse_le, arretee_pour_impaye_le")
        .not("prelevement_refuse_le", "is", null)
    : { data: null };
  const impayes = new Map(
    ((lignesImpayes ?? []) as { profile_id: string; prelevement_refuse_le: string; arretee_pour_impaye_le: string | null }[]).map(
      (r) => [r.profile_id, r],
    ),
  );
  const jourCourt = (d: string | Date) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

  // Le premier métier d'un talent, celui que l'équipe vérifie (22/12/2026,
  // Sarah : « un 1er métier que je vérifie »), sous sa catégorie.
  const premierMetierDe = new Map<string, string>();
  if (service) {
    const { data: libellesRoles } = await service.from("roles").select("slug, label_fr");
    const nomDe = new Map(((libellesRoles ?? []) as { slug: string; label_fr: string }[]).map((r) => [r.slug, r.label_fr]));
    // Par paquets de mille, la limite d'une lecture.
    for (let debutPaquet = 0; ; debutPaquet += 1000) {
      const { data: premiers } = await service
        .from("profiles")
        .select("id, metier_principal")
        .not("metier_principal", "is", null)
        .order("id")
        .range(debutPaquet, debutPaquet + 999);
      const paquet = (premiers ?? []) as { id: string; metier_principal: string }[];
      for (const l of paquet) premierMetierDe.set(l.id, nomDe.get(l.metier_principal) ?? l.metier_principal);
      if (paquet.length < 1000) break;
    }
  }

  const formatsDe = new Map(lignesLecteur.map((r) => [r.profile_id, r.formats]));
  const dispoDe = new Map(lignesLecteur.map((r) => [r.profile_id, r.availability_status]));

  // Pour les lecteurs (27/09, l'ancienne page Lecteurs rejoint celle-ci) :
  // le nombre de fiches et la date de la dernière, WFG 1 et WFG 2 réunis.
  // Et, derrière « Affichage », la satisfaction des auteurs (04/11) : combien
  // de fiches ont reçu chaque note, de une à cinq étoiles (14/12).
  const fichesDe = new Map<string, { n: number; derniere: string | null; notes: number[] }>();
  if (service && (sp.metier === "Lecteur" || String(sp.aff ?? "").includes("satisfaction"))) {
    const ids = lignesLecteur.map((r) => r.profile_id);
    const [{ data: nouvelles }, { data: anciensIds }] = await Promise.all([
      service
        .from("reading_reports")
        .select("reader_id, status, submitted_at, rating:reading_report_ratings(stars)")
        .in("reader_id", ids)
        .returns<{ reader_id: string; status: string; submitted_at: string | null; rating: { stars: number } | null }[]>(),
      service.from("profiles").select("id, legacy_user_id").in("id", ids).not("legacy_user_id", "is", null),
    ]);
    const ajoute = (id: string, date: string | null, note: number | null | undefined) => {
      const e = fichesDe.get(id) ?? { n: 0, derniere: null, notes: [] };
      e.n += 1;
      if (note) e.notes.push(note);
      if (date && (!e.derniere || date > e.derniere)) e.derniere = date;
      fichesDe.set(id, e);
    };
    for (const f of nouvelles ?? []) ajoute(f.reader_id, f.submitted_at, noteRetenue(f.rating?.stars, f.status === "validee_admin"));
    const parAncien = new Map((anciensIds ?? []).map((p) => [p.legacy_user_id as number, p.id as string]));
    if (parAncien.size) {
      // Plus de 1 000 fiches : l'API n'en rend que 1 000 par lecture.
      for (let debut = 0; ; debut += 1000) {
        const { data: anciennes } = await service
          .from("legacy_reading_reports")
          .select("reader_legacy_id, read_at, statut, author_rating")
          .in("reader_legacy_id", [...parAncien.keys()])
          .neq("statut", 0)
          .order("legacy_review_id")
          .range(debut, debut + 999);
        for (const f of anciennes ?? []) ajoute(parAncien.get(f.reader_legacy_id)!, f.read_at, noteRetenue(f.author_rating, f.statut === 2));
        if (!anciennes || anciennes.length < 1000) break;
      }
    }
  }

  // Les filtres, lus dans l'adresse : la page se partage et se recharge.
  // La recherche ignore les accents, la casse et les espaces en trop
  // (14/10 : « Isabelle Kévorkian » tapé ne trouvait pas le profil — un
  // « é » composé autrement, ou un double espace, suffisait à rater).
  const q = simplifier(sp.q ?? "");
  const metier = sp.metier ?? "";
  const format = sp.format ?? "";
  const annee = sp.annee ?? "";
  const pays = sp.pays ?? "";
  const adhesion = sp.adhesion ?? "";
  const projets = sp.projets ?? "";
  // Deux tris seulement (11/10, Sarah) : les plus récents ou les plus
  // anciens, par date d'inscription. Le nom se cherche par la case de
  // recherche, le nombre de projets a son propre filtre. Pour les lecteurs,
  // un troisième (05/11, Sarah) : ceux qui ont fait le plus de fiches en tête.
  const tri = sp.tri === "anciens" ? "anciens" : sp.tri === "fiches" && metier === "Lecteur" ? "fiches" : "recents";
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  // Par défaut, rien de coché : le nom et l'email. Le profil étendu ajoute
  // la photo, le pays, le code postal, la ville et la référence.
  // Plusieurs cases cochées = plusieurs « aff » dans l'adresse, donc une
  // liste et non un texte (plantage du 11/10 au décochage d'une case).
  const affBrut = sp.aff as string | string[] | undefined;
  const affichage = new Set(
    (Array.isArray(affBrut) ? affBrut : (affBrut ?? "").split(",")).map((x) => x.trim()).filter(Boolean),
  );

  // Les métiers sont regroupés par libellé : « producer » (WFG 1) et
  // « producteur » (WFG 2) sont le même métier.
  const metierDeCle = (cle: string | null) => (cle ? (METIERS[cle] ?? cle) : null);
  const metiersPresents = new Map<string, number>();
  const paysPresents = new Map<string, number>();
  const anneesPresentes = new Set<number>();
  // Un lecteur compte comme « Lecteur » même si son métier est autre
  // (ou inconnu) : c'est la marque « lecteur » de WFG 2 qui fait foi.
  const estLecteur = (m: Membre) => m.est_lecteur || m.role_wfg1 === "reader";
  // Les profils à valider (27/09, l'ancienne page « Profils à valider »
  // rejoint celle-ci) : producteurs et talents inscrits sur WFG 2, hors
  // lecteurs. Les comptes repris de WFG 1 ne sont pas des inscriptions.
  // Seulement ceux en attente (29/11 : les validés y restaient pour toujours).
  const aValider = (m: Membre) =>
    m.validation_status === "en_attente" && !m.est_lecteur && m.role_wfg1 === null;
  for (const m of tous) {
    const libelle = metierDeCle(m.category ?? m.role_wfg1);
    if (libelle && libelle !== "Lecteur") metiersPresents.set(libelle, (metiersPresents.get(libelle) ?? 0) + 1);
    if (estLecteur(m)) metiersPresents.set("Lecteur", (metiersPresents.get("Lecteur") ?? 0) + 1);
    if (m.country) paysPresents.set(m.country, (paysPresents.get(m.country) ?? 0) + 1);
    // L'année d'inscription (11/10, Sarah) : un filtre pour ne pas tout
    // afficher, la page est lourde. L'année du dernier projet ne servait à
    // rien : tous les projets repris portent la date de la reprise.
    anneesPresentes.add(new Date(m.inscrit_le).getFullYear());
  }

  const filtres = tous.filter((m) => {
    if (q && !simplifier(`${m.full_name ?? ""} ${m.email ?? ""}`).includes(q)) return false;
    if (metier === "avalider") {
      if (!aValider(m)) return false;
    } else if (metier === "Lecteur" ? !estLecteur(m) : metier && metierDeCle(m.category ?? m.role_wfg1) !== metier) return false;
    if (format && !(m.formats ?? []).includes(format)) return false;
    if (annee && String(new Date(m.inscrit_le).getFullYear()) !== annee) return false;
    if (pays && m.country !== pays) return false;
    if (adhesion === "active" && !m.adhesion) return false;
    if (adhesion === "aucune" && m.adhesion) return false;
    if (adhesion === "offerte" && !offertes.has(m.profile_id)) return false;
    if (adhesion === "payee" && !(m.adhesion && payees.has(m.profile_id) && !offertes.has(m.profile_id))) return false;
    if (projets === "0" && m.nb_projets !== 0) return false;
    if (projets === "1" && m.nb_projets !== 1) return false;
    if (projets === "2" && m.nb_projets !== 2) return false;
    if (projets === "3" && m.nb_projets < 3) return false;
    return true;
  });

  const nbFiches = (m: Membre) => fichesDe.get(m.profile_id)?.n ?? 0;
  // Les lecteurs (16/11, Sarah) : les disponibles d'abord, puis les peu
  // disponibles, puis les indisponibles ; tout en bas, ceux qui n'ont aucun
  // format coché (ils ne reçoivent rien).
  const rangLecteur = (m: Membre) => {
    const formats = formatsDe.get(m.profile_id);
    if (formats && formats.length === 0) return 3;
    const dispo = dispoDe.get(m.profile_id) ?? "vert";
    return dispo === "rouge" ? 2 : dispo === "orange" ? 1 : 0;
  };
  filtres.sort((a, b) =>
    (metier === "Lecteur" ? rangLecteur(a) - rangLecteur(b) : 0) ||
    // À rang égal, les plus actifs d'abord : dernière fiche la plus récente.
    (metier === "Lecteur"
      ? (fichesDe.get(b.profile_id)?.derniere ?? "").localeCompare(fichesDe.get(a.profile_id)?.derniere ?? "")
      : 0) ||
    (tri === "fiches"
      ? nbFiches(b) - nbFiches(a) || b.inscrit_le.localeCompare(a.inscrit_le)
      : tri === "anciens"
        ? a.inscrit_le.localeCompare(b.inscrit_le)
        : b.inscrit_le.localeCompare(a.inscrit_le)),
  );

  const nbPages = Math.max(1, Math.ceil(filtres.length / PAR_PAGE));
  const pageCourante = Math.min(page, nbPages);
  const visibles = filtres.slice((pageCourante - 1) * PAR_PAGE, pageCourante * PAR_PAGE);
  // Liste « À valider » : les profils qui ont au moins une langue, pour dire
  // sur la ligne ce qui manque (23/12/2026, Sarah : « Uniquement ce qui n'est
  // pas complet comme cela je me connecte à sa place »).
  const avecLangue = new Set<string>();
  if (service && metier === "avalider" && visibles.length) {
    const { data: langues } = await service
      .from("profile_languages")
      .select("profile_id")
      .in("profile_id", visibles.map((m) => m.profile_id));
    for (const l of (langues ?? []) as { profile_id: string }[]) avecLangue.add(l.profile_id);
  }
  const manquesDe = (m: Membre) =>
    [
      !m.country && "pays",
      !m.city?.trim() && "ville",
      !avecLangue.has(m.profile_id) && "langue",
      !m.avatar_url && "photo",
      !m.biofilmo?.trim() && "bio",
    ].filter(Boolean) as string[];


  // Le téléphone dans le profil étendu (25/10, Sarah) : celui du formulaire
  // « Qui êtes-vous ? », sinon celui des coordonnées de dépôt.
  const telephoneDe = new Map<string, string>();
  if (service && affichage.has("etendu") && visibles.length) {
    const ids = visibles.map((m) => m.profile_id);
    const [{ data: prives }, { data: contacts }] = await Promise.all([
      service.from("profile_private_details").select("profile_id, phone").in("profile_id", ids),
      service.from("profile_contact_info").select("profile_id, phone").in("profile_id", ids),
    ]);
    for (const r of [...(contacts ?? []), ...(prives ?? [])] as { profile_id: string; phone: string | null }[]) {
      if (r.phone?.trim()) telephoneDe.set(r.profile_id, r.phone.trim());
    }
  }

  // Qui a invité chaque membre (25/12, Sarah ; 0505) : case vide = inscrit
  // directement, donc à surveiller de plus près.
  const invitantDe = new Map<string, { id: string; nom: string }>();
  // Combien de personnes chaque membre a amenées (26/12, Sarah : « On pourra
  // voir combien ils en amènent ? »).
  const aInvite = new Map<string, number>();
  if (service && affichage.has("invite") && visibles.length) {
    const { data: amenes } = await service
      .from("recommandations")
      .select("invitant_id")
      .in("invitant_id", visibles.map((m) => m.profile_id));
    for (const l of (amenes ?? []) as { invitant_id: string }[]) {
      aInvite.set(l.invitant_id, (aInvite.get(l.invitant_id) ?? 0) + 1);
    }
  }
  if (service && affichage.has("invite") && visibles.length) {
    const { data: liens } = await service
      .from("recommandations")
      .select("invite_id, invitant_id")
      .in("invite_id", visibles.map((m) => m.profile_id))
      .not("invitant_id", "is", null);
    const lignes = (liens ?? []) as { invite_id: string; invitant_id: string }[];
    if (lignes.length) {
      const { data: noms } = await service
        .from("profiles")
        .select("id, full_name")
        .in("id", [...new Set(lignes.map((l) => l.invitant_id))]);
      const nomDe = new Map(((noms ?? []) as { id: string; full_name: string | null }[]).map((n) => [n.id, n.full_name]));
      for (const l of lignes) {
        invitantDe.set(l.invite_id, { id: l.invitant_id, nom: nomDe.get(l.invitant_id)?.trim() || "Sans nom" });
      }
    }
  }

  // Le mémo de l'administration sur le profil (07/12, d'abord pour les
  // membres sans doute décédés), lu sous le nom.
  const memoDe = new Map<string, string>();
  if (service && visibles.length) {
    const { data: memos } = await service
      .from("profils_memos_admin")
      .select("profile_id, memo")
      .in("profile_id", visibles.map((m) => m.profile_id));
    for (const r of (memos ?? []) as { profile_id: string; memo: string }[]) memoDe.set(r.profile_id, r.memo);
  }

  // Les projets des membres affichés, pour y aller d'un clic (27/09,
  // comme le bouton « Fichier » de WFG 1).
  const idsVisibles = visibles.filter((m) => m.nb_projets > 0).map((m) => m.profile_id);
  const { data: projetsVisibles } = idsVisibles.length
    ? await supabase
        .from("projects")
        .select("id, title, owner_id, format, masque_par_admin_le")
        .in("owner_id", idsVisibles)
        .order("created_at", { ascending: false })
    : { data: [] };
  type ProjetLigne = { id: string; title: string; format: string | null; masque_par_admin_le: string | null };
  const projetsDe = new Map<string, ProjetLigne[]>();
  for (const pr of (projetsVisibles ?? []) as (ProjetLigne & { owner_id: string })[]) {
    projetsDe.set(pr.owner_id, [...(projetsDe.get(pr.owner_id) ?? []), pr]);
  }

  // Le scénario de chaque projet affiché, ouvert d'un clic dans un nouvel
  // onglet (10/10, Sarah : « accès aux textes en admin »). Un seul lot de
  // liens signés pour toute la page.
  const idsProjets = (projetsVisibles ?? []).map((pr) => pr.id);
  const { data: scenarios } = idsProjets.length
    ? await supabase.from("project_files").select("project_id, storage_path").eq("kind", "scenario").in("project_id", idsProjets)
    : { data: [] };
  // La date de dépôt devant le bouton du scénario (28/10, Sarah) : la vraie
  // date de WFG 1 pour les projets repris (migration 0211).
  const { data: dates } = idsProjets.length
    ? await supabase.rpc("dates_depot_projets", { ids: idsProjets })
    : { data: [] };
  const deposeLe = new Map(
    ((dates ?? []) as { project_id: string; depose_le: string }[]).map((d) => [d.project_id, d.depose_le]),
  );
  const dateDepot = (projectId: string) =>
    deposeLe.has(projectId) ? (
      <span className={formStyles.hint} title="Date de dépôt"> · {dateCourte(deposeLe.get(projectId)!)}</span>
    ) : null;
  const cheminScenario = new Map((scenarios ?? []).map((f) => [f.project_id as string, f.storage_path as string]));
  const { data: signes } = cheminScenario.size
    ? await supabase.storage.from("scenarios").createSignedUrls([...cheminScenario.values()], 60 * 60)
    : { data: [] };
  const urlSignee = new Map((signes ?? []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
  const scenarioDe = (projectId: string) => {
    const chemin = cheminScenario.get(projectId);
    const url = chemin ? lienPdfAuLieuDe(urlSignee.get(chemin), chemin) : null;
    return url ? <LienScenario href={url} petit /> : null;
  };

  // L'adresse de l'écran avec ses filtres, sans le numéro de page (la pagination l'ajoute).
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (v && k !== "page") params.set(k, v);
  const baseMembres = `/admin/membres${params.size ? `?${params.toString()}` : ""}`;

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Membres" theme="clair">
      <FiltresAuto className={styles.filtres}>
        <input
          type="search"
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="Nom ou email"
          className={styles.recherche}
        />

        <select name="metier" defaultValue={metier} className={styles.menu}>
          <option value="">Tous les comptes</option>
          <option value="avalider">À valider ({tous.filter(aValider).length})</option>
          {[...metiersPresents.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([libelle, n]) => (
              <option key={libelle} value={libelle}>
                {libelle} ({n})
              </option>
            ))}
        </select>

        <select name="format" defaultValue={format} className={styles.menu}>
          <option value="">Tous les formats</option>
          {Object.entries(FORMATS).map(([cle, l]) => (
            <option key={cle} value={cle}>
              {l}
            </option>
          ))}
        </select>

        <select name="annee" defaultValue={annee} className={styles.menu}>
          <option value="">Inscrits en…</option>
          {[...anneesPresentes]
            .sort((a, b) => b - a)
            .map((a) => (
              <option key={a} value={String(a)}>
                {a}
              </option>
            ))}
        </select>

        <select name="pays" defaultValue={pays} className={styles.menu}>
          <option value="">Tous les pays</option>
          {[...paysPresents.entries()]
            .sort((a, b) => (nomDuPays(a[0]) ?? a[0]).localeCompare(nomDuPays(b[0]) ?? b[0], "fr"))
            .map(([code, n]) => (
              <option key={code} value={code}>
                {nomDuPays(code)} ({n})
              </option>
            ))}
        </select>

        <select name="adhesion" defaultValue={adhesion} className={styles.menu}>
          <option value="">Adhésions : toutes</option>
          <option value="active">Adhésion active</option>
          <option value="payee">Adhésion payée</option>
          <option value="offerte">Adhésion offerte</option>
          <option value="aucune">Sans adhésion</option>
        </select>

        <select name="projets" defaultValue={projets} className={styles.menu}>
          {PROJETS_CHOIX.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>

        <select name="tri" defaultValue={tri} className={styles.menu}>
          <option value="recents">Tri : les plus récents</option>
          <option value="anciens">Tri : les plus anciens</option>
          {metier === "Lecteur" && <option value="fiches">Tri : le plus de fiches</option>}
        </select>

        {/* « Affichage » : ce qu'on ajoute ou retire, comme sur WFG 1 —
            le profil étendu (photo, email, pays, code postal) dans la
            case du membre, les autres en colonnes. */}
        <CasesAffichage
          cases={[
            ["etendu", "Profil étendu"],
            ["biofilmo", "Biofilmo"],
            ["inscription", "Date d'inscription"],
            ["activite", "Dernière activité"],
            ["controle", "Nom sur la page du lien"],
            ["satisfaction", "Satisfaction des auteurs"],
            ["invite", "Invité par"],
          ]}
          cochees={[...affichage]}
        />

        <Link href="/admin/membres" className={styles.effacer}>
          Tout effacer
        </Link>
      </FiltresAuto>

      {metier === "Lecteur" && (
        <p className={formStyles.hint} style={{ marginTop: 16 }}>
          Le nombre de fiches mène à la page du lecteur (détail, factures).{" "}
          <Link href="/admin/lecteurs">Anciens lecteurs de WFG 1</Link>
        </p>
      )}
      <p className={formStyles.hint} style={{ marginTop: 16 }}>
        {filtres.length === tous.length
          ? `${tous.length} membres.`
          : `${filtres.length} membres sur ${tous.length}.`}{" "}
        {nbPages > 1 && `Page ${pageCourante} sur ${nbPages}.`}
      </p>

      <div className={adminStyles.tableWrap}>
        <table className={adminStyles.table}>
          <thead>
            <tr>
              <th className={styles.colMembre}>Membre</th>
              <th>Métier</th>
              <th>Projets</th>
              <th>Adhésion</th>
              {metier === "Lecteur" && <th>Disponibilité</th>}
              {metier === "Lecteur" && <th>Fiches</th>}
              {metier === "Lecteur" && <th>Dernière fiche</th>}
              {metier === "avalider" && <th>Validation</th>}
              {(metier === "avalider" || affichage.has("controle")) && <th>Nom sur la page</th>}
              {affichage.has("biofilmo") && <th>Biofilmo</th>}
              {affichage.has("inscription") && <th>Inscrit</th>}
              {affichage.has("activite") && <th>Dernière activité</th>}
              {affichage.has("satisfaction") && <th>Satisfaction des auteurs</th>}
              {affichage.has("invite") && <th>A invité</th>}
              {affichage.has("invite") && <th>Invité par</th>}
              <th></th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((m) => (
              <tr key={m.profile_id}>
                <td className={styles.colMembre}>
                  {affichage.has("etendu") ? (
                    <div className={styles.etendu}>
                      <span className={styles.photo} aria-hidden="true">
                        {m.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={photoNette(m.avatar_url) ?? undefined} alt="" />
                        ) : (
                          <span>{(m.full_name ?? "?").trim().charAt(0).toUpperCase()}</span>
                        )}
                      </span>
                      <div>
                        <Link href={`/membres/${m.profile_id}`}>{m.full_name ?? "Sans nom"}</Link>
                        <br />
                        <ChangerAdresseMembre profileId={m.profile_id} email={m.email} />
                        <br />
                        <span className={formStyles.hint}>
                          {[nomDuPays(m.country), m.postal_code, m.city].filter((x) => x && x !== "—").join(" · ") || "—"}
                        </span>
                        {telephoneDe.get(m.profile_id) && (
                          <>
                            <br />
                            <span className={formStyles.hint}>{telephoneDe.get(m.profile_id)}</span>
                          </>
                        )}
                        {m.website && (
                          <>
                            <br />
                            <a href={m.website} target="_blank" rel="noopener noreferrer" className={formStyles.hint}>
                              {m.website.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40)}
                            </a>
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      <Link href={`/membres/${m.profile_id}`}>{m.full_name ?? "Sans nom"}</Link>
                      <br />
                      <ChangerAdresseMembre profileId={m.profile_id} email={m.email} />
                    </>
                  )}
                  {memoDe.get(m.profile_id) && (
                    <p style={{ margin: "6px 0 0", fontSize: 13, color: "#b8860b" }}>{memoDe.get(m.profile_id)}</p>
                  )}
                </td>
                <td>
                  {m.est_lecteur ? (
                    metierDe(m)
                  ) : (
                    <>
                      <CategorieMembre profileId={m.profile_id} category={m.category} />
                      {m.category === "talent" && premierMetierDe.has(m.profile_id) && (
                        <span className={formStyles.hint}>{premierMetierDe.get(m.profile_id)}</span>
                      )}
                      {!m.category && m.role_wfg1 && (
                        <span className={formStyles.hint}>WFG 1 : {METIERS[m.role_wfg1] ?? m.role_wfg1}</span>
                      )}
                    </>
                  )}
                  {m.est_lecteur && <span className={adminStyles.badge}>lecteur</span>}
                  {m.est_lecteur && (
                    <FormatsLecteur profileId={m.profile_id} formats={formatsDe.get(m.profile_id) ?? null} />
                  )}
                </td>
                <td>
                  {m.nb_projets === 0 ? (
                    "0"
                  ) : m.nb_projets === 1 && projetsDe.get(m.profile_id)?.[0] ? (
                    <>
                      <Link href={`/projet/${projetsDe.get(m.profile_id)![0].id}`} className={styles.projetLien}>
                        {projetsDe.get(m.profile_id)![0].title}
                      </Link>
                      {/* Le format à côté du titre (10/10, Sarah) : LM, CM, Séries, VR/360. */}
                      {formatCourt(projetsDe.get(m.profile_id)![0].format)}
                      {masquee(projetsDe.get(m.profile_id)![0].masque_par_admin_le)}
                      {dateDepot(projetsDe.get(m.profile_id)![0].id)}
                      {scenarioDe(projetsDe.get(m.profile_id)![0].id)}
                    </>
                  ) : (
                    <details className={styles.projets}>
                      <summary>{m.nb_projets} projets</summary>
                      <ul>
                        {(projetsDe.get(m.profile_id) ?? []).map((pr) => (
                          <li key={pr.id}>
                            <Link href={`/projet/${pr.id}`}>{pr.title}</Link>
                            {formatCourt(pr.format)}
                            {masquee(pr.masque_par_admin_le)}
                            {dateDepot(pr.id)}
                            {scenarioDe(pr.id)}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </td>
                <td>
                  <AdhesionMembre profileId={m.profile_id} plan={m.adhesion} offerte={offertes.has(m.profile_id)} />
                  {m.adhesion && !offertes.has(m.profile_id) && payees.get(m.profile_id)?.started_at && payees.get(m.profile_id)?.expires_at && (
                    <p style={{ margin: "4px 0 0", fontSize: 12, color: "#6b6b6b" }}>
                      du {new Date(payees.get(m.profile_id)!.started_at!).toLocaleDateString("fr-FR")} au{" "}
                      {new Date(payees.get(m.profile_id)!.expires_at!).toLocaleDateString("fr-FR")}
                    </p>
                  )}
                  {impayes.has(m.profile_id) && (
                    <p style={{ margin: "4px 0 0", fontSize: 12, color: "#da2c25" }}>
                      Prélèvement refusé le {jourCourt(impayes.get(m.profile_id)!.prelevement_refuse_le)}.{" "}
                      {impayes.get(m.profile_id)!.arretee_pour_impaye_le
                        ? `Adhésion arrêtée le ${jourCourt(impayes.get(m.profile_id)!.arretee_pour_impaye_le!)}.`
                        : `Arrêt le ${jourCourt(new Date(new Date(impayes.get(m.profile_id)!.prelevement_refuse_le).getTime() + 7 * 24 * 3600 * 1000))}.`}
                    </p>
                  )}
                </td>
                {metier === "Lecteur" && (
                  <td>
                    <DisponibiliteLecteur profileId={m.profile_id} statut={dispoDe.get(m.profile_id) ?? "vert"} />
                  </td>
                )}
                {metier === "Lecteur" && (
                  <td>
                    <Link href={`/admin/lecteurs/${m.profile_id}`}>{fichesDe.get(m.profile_id)?.n ?? 0}</Link>
                  </td>
                )}
                {metier === "Lecteur" && <td>{dateCourte(fichesDe.get(m.profile_id)?.derniere ?? null)}</td>}
                {metier === "avalider" && (
                  <td>
                    {m.website ? (
                      <BoutonValidation profileId={m.profile_id} statut={m.validation_status} />
                    ) : (
                      <span className={formStyles.hint}>en attente — pas de référence</span>
                    )}
                    {manquesDe(m).length > 0 && (
                      <p style={{ margin: "6px 0 0", fontSize: 13, color: "#da2c25" }}>Manque : {manquesDe(m).join(", ")}</p>
                    )}
                  </td>
                )}
                {(metier === "avalider" || affichage.has("controle")) && (
                  <td>
                    <ControleNom profileId={m.profile_id} aLien={Boolean(m.website?.trim())} auto={metier === "avalider"} />
                  </td>
                )}
                {affichage.has("biofilmo") && (
                  <td className={styles.biofilmo}>{m.biofilmo?.slice(0, 160) || "—"}</td>
                )}
                {affichage.has("inscription") && <td>{dateCourte(m.inscrit_le)}</td>}
                {affichage.has("activite") && <td>{dateCourte(m.derniere_activite)}</td>}
                {affichage.has("satisfaction") && (
                  <td className={styles.satisfaction}>
                    {fichesDe.has(m.profile_id) ? (
                      <Link href={`/admin/lecteurs/${m.profile_id}`}>
                        {NOTES_SATISFACTION.map((note) => {
                          const n = fichesDe.get(m.profile_id)!.notes.filter((x) => x === note).length;
                          return (
                            <span key={note} className={n ? undefined : styles.satisfactionZero}>
                              <Etoiles note={note} courte taille={14} /> {n}
                            </span>
                          );
                        })}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                )}
                {affichage.has("invite") && <td>{aInvite.get(m.profile_id) ?? "—"}</td>}
                {affichage.has("invite") && (
                  <td>
                    {invitantDe.has(m.profile_id) ? (
                      <Link href={`/membres/${invitantDe.get(m.profile_id)!.id}`}>
                        {invitantDe.get(m.profile_id)!.nom}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                )}
                <td>
                  <form action={prendreLaPlace}>
                    <input type="hidden" name="profile_id" value={m.profile_id} />
                    <button
                      type="submit"
                      className={adminStyles.linkButton}
                      title="Se connecter à sa place"
                    >
                      Prendre sa place
                    </button>
                  </form>
                  <Link
                    href={`/admin/membres/ecrire/${m.profile_id}`}
                    className={adminStyles.linkButton}
                    style={{ display: "block", marginTop: 6 }}
                  >
                    Écrire
                  </Link>
                  <DeverrouillerCineMatch profileId={m.profile_id} />
                  <SupprimerMembre profileId={m.profile_id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination
        page={pageCourante}
        pages={nbPages}
        total={filtres.length}
        parPage={PAR_PAGE}
        base={baseMembres}
        libelle="Pages des membres"
      />
      {/* Les lecteurs de WFG 1 sans compte (04/11) : certains reviennent après des années. */}
      {metier === "Lecteur" && <AnciensLecteurs satisfaction={affichage.has("satisfaction")} />}
    </PageShell>
  );
}
