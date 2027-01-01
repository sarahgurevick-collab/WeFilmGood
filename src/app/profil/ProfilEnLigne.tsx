"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import TambourCineMatch, { type QuestionTambour } from "@/app/cinevibe/TambourCineMatch";
import { Ligne } from "@/app/mes-projets/FicheEnLigne";
import s from "@/app/mes-projets/fiche.module.css";
import deposer from "@/app/projet/deposer.module.css";
import Explication from "@/components/Explication";
import SilhouetteFloue from "@/components/SilhouetteFloue";
import { MIN_REPONSES } from "@/lib/cinematch-constantes";
import formStyles from "@/components/form.module.css";
import { PAYS } from "@/lib/pays";
import {
  basculerLangue,
  basculerMetier,
  enregistrerDomainesEcriture,
  enregistrerCategorie,
  enregistrerChampProfil,
  enregistrerOuiNon,
  enregistrerTrancheAge,
  type ChampProfil,
  type Retour,
} from "./actions-en-ligne";
import { METIERS_AUTRE_METIER, METIERS_D_AUTEUR, METIERS_JE_SUIS, METIERS_PRINCIPAUX, METIERS_SECONDAIRES, questionAgentConcernee } from "./metiers";

/** Les métiers du bloc « Professionnel de l'industrie », tous à égalité (23/12/2026, Sarah). */
const METIERS_PRO = ["producteur", ...METIERS_JE_SUIS, ...METIERS_AUTRE_METIER];
import FilmsPreferes from "./FilmsPreferes";
import type { FilmPrefere } from "./films-preferes";
import p from "./profil-en-ligne.module.css";
import profilStyles from "./profil.module.css";
import { TRANCHES_AGE } from "./tranches-age";

// Le titre du sélecteur (18/12, Sarah : « Oui, mets « Ton âge » »).
const TITRE_TRANCHE_AGE = "Ton âge";

/**
 * « Mon profil » rempli sur place (06/12/2026, Sarah : « plus simple et
 * surtout mieux sur téléphone », sur le modèle de « Mes projets »). En haut,
 * le chapeau, où l'on change sa photo et
 * où l'on écrit son prénom et son nom. En dessous, les lignes qui se
 * déroulent. Chaque champ s'enregistre quand on en sort ; seul « Je suis… »
 * garde un bouton pour un producteur ou un autre talent (validation par
 * l'équipe : « c'est le cœur de la plateforme »).
 */

export type ProfilDonnees = {
  /** Les 3 films préférés du CinéFan (09/12 ; 0396). */
  films_preferes?: FilmPrefere[];
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  category: string | null;
  validation_status: string | null;
  website: string | null;
  biofilmo: string | null;
  societe: string | null;
  agent_name: string | null;
  agent_reponse: boolean | null;
  site_reponse: boolean | null;
  reseaux_reponse: boolean | null;
  city: string | null;
  country: string | null;
  telephone: string | null;
  linkedin: string | null;
  /** Le site d'un producteur ou d'un autre talent (« Ton parcours », 08/12). */
  site_pro: string | null;
  /** La page IMDb d'un auteur, facultative (« Ton parcours », 08/12). */
  imdb: string | null;
  metiers: string[];
  metier_principal: string | null;
  langues: string[];
  /** Le profil du CinéFan (07/12). */
  annee_naissance: number | null;
  tranche_age: string | null;
};

const CATEGORIES = [
  { value: "auteur", label: "Auteur", hint: "J'écris. Profil actif immédiatement." },
  { value: "producteur", label: "Producteur", hint: "Validation par l'équipe de la Maison des Scénaristes/WeFilmGood." },
  {
    value: "talent",
    label: "Autre talent",
    hint: "Réalisateur, compositeur, comédien, directeur photo, monteur… Validation par l'équipe de la Maison des Scénaristes/WeFilmGood.",
  },
];

const LANGUES_PRINCIPALES = ["fr", "en"];

export default function ProfilEnLigne({
  donnees,
  libellesMetiers,
  toutesLangues,
  questions,
  nbReponses,
  photo,
  replique,
  matchDuJour,
  invitation,
  rempli,
  ligneOuverte = null,
  choixPropose = null,
}: {
  donnees: ProfilDonnees;
  libellesMetiers: Record<string, string>;
  toutesLangues: { code: string; label: string }[];
  questions: QuestionTambour[];
  nbReponses: number;
  /** La photo ronde (ChampPhoto), préparée par la page. */
  photo: ReactNode;
  /** Une réplique du portrait chinois, et le match du jour : rendus par la page. */
  replique: ReactNode;
  matchDuJour: ReactNode;
  /** Le lien d'invitation, dans le chapeau (30/12, Sarah : tout en bas, on ne le voyait pas). */
  invitation?: ReactNode;
  /** Bloc rempli : les phrases grises se rangent derrière un « ? » (24/11). */
  rempli: { identite: boolean; parcours: boolean };
  ligneOuverte?: string | null;
  /** Le métier cliqué sur l'accueil (17/12) : proposé, pas encore enregistré. */
  choixPropose?: string | null;
}) {
  const router = useRouter();

  // Suit les réponses CinéVibe pendant qu'on répond : la ligne passe au vert
  // sans attendre qu'on la referme (13/12).
  const [reponsesGardees, setReponsesGardees] = useState(nbReponses);

  // ---- Les champs de texte : ce qui est enregistré, et ce qui est affiché.
  const initiaux: Record<ChampProfil, string> = {
    first_name: donnees.first_name,
    last_name: donnees.last_name,
    biofilmo: donnees.biofilmo ?? "",
    societe: donnees.societe ?? "",
    city: donnees.city ?? "",
    country: donnees.country?.toUpperCase() ?? "",
    phone: donnees.telephone ?? "",
    agent_name: donnees.agent_name ?? "",
    // Auteur : son site (profiles.website). Producteur ou autre talent : le
    // site donné dans « Ton parcours » — la référence de « Je suis… » est un
    // lien lié à la personne (IMDb), pas le site (08/12, Sarah).
    site: donnees.category === "auteur" || donnees.category === "cinephile" ? (donnees.website ?? "") : (donnees.site_pro ?? ""),
    linkedin: donnees.linkedin ?? "",
    imdb: donnees.category === "auteur" ? (donnees.imdb ?? "") : "",
    annee_naissance: donnees.annee_naissance ? String(donnees.annee_naissance) : "",
  };
  const [enregistres, setEnregistres] = useState<Record<string, string>>(initiaux);
  const [textes, setTextes] = useState<Record<string, string>>(initiaux);
  const [signes, setSignes] = useState<Record<string, string>>({});
  const [ouverte, setOuverte] = useState<string | null>(ligneOuverte);

  const signe = (cle: string, retour: Retour) => {
    setSignes((avant) => ({ ...avant, [cle]: retour.ok ? "ok" : retour.message || "Non enregistré. Réessaie." }));
    if (retour.ok) {
      window.setTimeout(() => setSignes((avant) => (avant[cle] === "ok" ? { ...avant, [cle]: "" } : avant)), 2200);
      router.refresh();
    }
  };

  const marque = (cle: string) =>
    signes[cle] === "ok" ? (
      <span className={s.ok} role="status" aria-label="Enregistré">
        ✓
      </span>
    ) : signes[cle] ? (
      <span className={s.refus} role="alert">
        {signes[cle]}
      </span>
    ) : null;

  /** Un champ de texte : enregistré à la sortie, s'il a changé. */
  const sortir = async (champ: ChampProfil) => {
    const valeur = (textes[champ] ?? "").trim();
    if (valeur === (enregistres[champ] ?? "").trim()) return;
    let retour: Retour;
    try {
      retour = await enregistrerChampProfil(champ, valeur);
    } catch {
      retour = { ok: false };
    }
    if (retour.ok) setEnregistres((avant) => ({ ...avant, [champ]: valeur }));
    // Le parcours écrit vaut « non » aux questions laissées sans réponse,
    // comme l'envoi de l'ancien formulaire : sinon « Site internet »
    // resterait dans « Il manque » sans qu'on puisse répondre non.
    if (retour.ok && champ === "biofilmo") {
      if (categorie === "auteur" && donnees.site_reponse === null && !ouiNon.site_reponse) {
        enregistrerOuiNon("site_reponse", false, true).catch(() => undefined);
      }
      if (donnees.reseaux_reponse === null && !ouiNon.reseaux_reponse) {
        enregistrerOuiNon("reseaux_reponse", false, true).catch(() => undefined);
      }
    }
    // Refusé (champ obligatoire vidé) : l'ancienne valeur revient. Seulement
    // si c'est refusé : du 06 au 14/12, elle revenait aussi après un
    // enregistrement réussi, et repartait par-dessus la nouvelle au passage suivant.
    if (!retour.ok) setTextes((avant) => ({ ...avant, [champ]: enregistres[champ] ?? "" }));
    signe(champ, retour);
  };
  const ecrire = (champ: ChampProfil) => (e: { target: { value: string } }) =>
    setTextes((avant) => ({ ...avant, [champ]: e.target.value }));
  const champTexte = (champ: ChampProfil) => ({
    value: textes[champ] ?? "",
    onChange: ecrire(champ),
    onBlur: () => sortir(champ),
  });

  // ---- Je suis…
  const [categorie, setCategorie] = useState(donnees.category);
  const [choix, setChoix] = useState(donnees.category ?? choixPropose ?? "");
  const [reference, setReference] = useState(donnees.category !== "auteur" ? (donnees.website ?? "") : "");
  const [envoiCategorie, setEnvoiCategorie] = useState(false);
  const proChoisi = choix === "producteur" || choix === "talent";
  // Le premier métier d'un talent ; celui cliqué sur l'accueil est proposé.
  const [premierEnregistre, setPremierEnregistre] = useState(donnees.category === "talent" ? (donnees.metier_principal ?? "") : "");
  const [premierMetier, setPremierMetier] = useState(
    donnees.category === "talent"
      ? (donnees.metier_principal ?? "")
      : !donnees.category && choixPropose === "talent"
        ? (METIERS_JE_SUIS.find((m) => donnees.metiers.includes(m)) ?? "")
        : "",
  );
  // Les domaines d'écriture d'un auteur : aucun, un ou plusieurs (23/12,
  // Sarah : « Laisser la possibilité de cocher plusieurs cases »).
  const [domaines, setDomaines] = useState<string[]>(
    METIERS_D_AUTEUR.filter((m) => donnees.metiers.includes(m) || (donnees.category === "auteur" && donnees.metier_principal === m)),
  );
  // Deux blocs (23/12/2026, maquette de Sarah) : « Auteur », ou
  // « Professionnel de l'industrie » ; un seul est ouvert.
  const [bloc, setBloc] = useState<"" | "auteur" | "pro">(choix === "auteur" ? "auteur" : choix ? "pro" : "");
  const confirmerCategorie = async () => {
    setEnvoiCategorie(true);
    let retour: Retour;
    try {
      retour = await enregistrerCategorie(choix, reference, choix === "talent" ? premierMetier : "");
      if (retour.ok && choix === "auteur") retour = await enregistrerDomainesEcriture(domaines);
    } catch {
      retour = { ok: false };
    }
    setEnvoiCategorie(false);
    if (retour.ok) {
      setCategorie(choix);
      const garde = choix === "talent" ? premierMetier || premierEnregistre : "";
      setPremierEnregistre(garde);
      setPremierMetier(garde);
      if (garde) setMetiers((avant) => (avant.includes(garde) ? avant : [...avant, garde]));
      if (choix === "auteur") setMetiers((avant) => [...avant.filter((m) => !METIERS_D_AUTEUR.includes(m)), ...domaines]);
    }
    signe("categorie", retour);
  };
  // Un auteur sans catégorie encore choisie : actif tout de suite, sans
  // bouton. Un producteur ou un autre talent déjà validé qui toucherait
  // « Auteur » par erreur perdrait sa validation : il confirme d'un bouton.
  const choisir = (valeur: string) => {
    setChoix(valeur);
    // L'IMDb déjà donné comme auteur devient la référence proposée (14/12, Sarah : Bruno Ballouard).
    if ((valeur === "producteur" || valeur === "talent") && !reference.trim()) setReference((textes.imdb ?? "").trim());
    setSignes((avant) => ({ ...avant, categorie: "" }));
    if (valeur === "auteur" && !categorie) {
      enregistrerCategorie("auteur", "")
        .then((retour) => {
          if (retour.ok) setCategorie("auteur");
          signe("categorie", retour);
        })
        .catch(() => signe("categorie", { ok: false }));
    }
  };
  const boutonCategorie =
    choix &&
    (choix !== categorie ||
      (proChoisi && reference.trim() !== (donnees.website ?? "").trim()) ||
      (choix === "talent" && !!premierMetier && premierMetier !== premierEnregistre));

  // ---- Les oui/non de « Ton parcours ».
  const [ouiNon, setOuiNon] = useState({
    agent_reponse: donnees.agent_reponse === true,
    site_reponse: donnees.site_reponse ?? !!(donnees.category === "auteur" && donnees.website),
    reseaux_reponse: donnees.reseaux_reponse ?? !!(donnees.linkedin || donnees.site_pro || (donnees.category === "auteur" && donnees.imdb)),
  });
  const basculerOuiNon = async (question: keyof typeof ouiNon, oui: boolean) => {
    setOuiNon((avant) => ({ ...avant, [question]: oui }));
    if (!oui) {
      const lie: Record<string, ChampProfil> = { agent_reponse: "agent_name", site_reponse: "site", reseaux_reponse: "linkedin" };
      setEnregistres((avant) => ({ ...avant, [lie[question]]: "" }));
      setTextes((avant) => ({ ...avant, [lie[question]]: "" }));
      // « Non » aux réseaux efface aussi le site du producteur ou du talent.
      if (question === "reseaux_reponse") {
        const aussi = categorie === "auteur" ? "imdb" : "site";
        setEnregistres((avant) => ({ ...avant, [aussi]: "" }));
        setTextes((avant) => ({ ...avant, [aussi]: "" }));
      }
    }
    let retour: Retour;
    try {
      retour = await enregistrerOuiNon(question, oui);
    } catch {
      retour = { ok: false };
    }
    signe(question, retour);
  };
  const interrupteur = (question: keyof typeof ouiNon, libelle: string) => (
    <label className={deposer.question}>
      <span>{libelle}</span>
      <span className={deposer.interrupteur}>
        <input
          type="checkbox"
          aria-label={libelle}
          checked={ouiNon[question]}
          onChange={(e) => basculerOuiNon(question, e.target.checked)}
        />
        <span className={deposer.rond} aria-hidden="true" />
      </span>
    </label>
  );

  // ---- Métiers et langues : un ovale touché s'enregistre aussitôt.
  const [metiers, setMetiers] = useState<string[]>(donnees.metiers);
  const toucherMetier = async (slug: string) => {
    const coche = !metiers.includes(slug);
    setMetiers((avant) => (coche ? [...avant, slug] : avant.filter((m) => m !== slug)));
    let retour: Retour;
    try {
      retour = await basculerMetier(slug, coche);
    } catch {
      retour = { ok: false };
    }
    if (!retour.ok) setMetiers((avant) => (coche ? avant.filter((m) => m !== slug) : [...avant, slug]));
    signe("metiers", retour);
  };

  // ---- « Je suis… » en deux blocs (23/12/2026, maquette de Sarah).
  // « Auteur » : actif tout de suite, ses domaines d'écriture à cocher.
  // « Professionnel de l'industrie » : un métier, vérifié par l'équipe.
  const ouvrirAuteur = () => {
    setBloc("auteur");
    if (choix !== "auteur") choisir("auteur");
  };
  const choisirPro = (slug: string) => {
    const valeur = slug === "producteur" ? "producteur" : "talent";
    if (choix !== valeur) choisir(valeur);
    setPremierMetier(valeur === "talent" ? slug : "");
    setSignes((avant) => ({ ...avant, categorie: "" }));
  };
  const choisirDomaine = async (slug: string) => {
    const anciens = domaines;
    const nouveaux = METIERS_D_AUTEUR.filter((m) => (m === slug ? !anciens.includes(m) : anciens.includes(m)));
    setDomaines(nouveaux);
    // Pas encore auteur pour le site : les domaines partent avec « Enregistrer ».
    if (categorie !== "auteur") return;
    let retour: Retour;
    try {
      retour = await enregistrerDomainesEcriture(nouveaux);
    } catch {
      retour = { ok: false };
    }
    if (retour.ok) setMetiers((avant) => [...avant.filter((m) => !METIERS_D_AUTEUR.includes(m)), ...nouveaux]);
    else setDomaines(anciens);
    signe("categorie", retour);
  };

  const [langues, setLangues] = useState<string[]>(donnees.langues);
  const [autresLangues, setAutresLangues] = useState(donnees.langues.some((l) => !LANGUES_PRINCIPALES.includes(l)));
  const toucherLangue = async (code: string) => {
    const coche = !langues.includes(code);
    setLangues((avant) => (coche ? [...avant, code] : avant.filter((l) => l !== code)));
    let retour: Retour;
    try {
      retour = await basculerLangue(code, coche);
    } catch {
      retour = { ok: false };
    }
    if (!retour.ok) setLangues((avant) => (coche ? avant.filter((l) => l !== code) : [...avant, code]));
    signe("langues", retour);
  };

  const ovale = (actif: boolean, libelle: string, surClic: () => void, cle: string) => (
    <button key={cle} type="button" className={actif ? s.choisi : s.choix} aria-pressed={actif} onClick={surClic}>
      {libelle}
    </button>
  );

  const basculer = (cle: string) => setOuverte((avant) => (avant === cle ? null : cle));

  // ---- Le CinéFan (07/12/2026, Sarah) : un profil à lui, sans rien du
  // métier — prénom, photo, ville, pays, année de naissance, tranche d'âge
  // (18/12 : un seul choix parmi cinq, à la place de « étudiant » / « à la
  // retraite »), CinéVibe.
  const cinefan = donnees.category === "cinephile";
  const [trancheAge, setTrancheAge] = useState(donnees.tranche_age ?? "");
  const choisirTrancheAge = async (valeur: string) => {
    const avant = trancheAge;
    setTrancheAge(valeur);
    let retour: Retour;
    try {
      retour = await enregistrerTrancheAge(valeur);
    } catch {
      retour = { ok: false };
    }
    if (!retour.ok) setTrancheAge(avant);
    signe("tranche_age", retour);
  };

  // ---- Ce que montre le chapeau, à jour de ce qu'on vient de choisir.
  const libelleCategorie = cinefan ? "CinéFan" : CATEGORIES.find((c) => c.value === categorie)?.label;
  // Le choix de « Je suis… » n'est pas reproposé dans « Mes autres compétences ».
  // D'après le bouton allumé, même avant « Enregistrer » (23/12 : Sarah a
  // vu « Producteur » allumé en haut et encore proposé dessous).
  const dejaEnLigne1 =
    choix === "auteur" ? METIERS_D_AUTEUR : choix === "producteur" ? ["producteur"] : choix === "talent" ? [premierMetier || premierEnregistre] : [];
  const proAllume = (m: string) => (m === "producteur" ? choix === "producteur" : choix === "talent" && premierMetier === m);
  const metiersRanges = [...METIERS_PRINCIPAUX, ...METIERS_SECONDAIRES].filter((m) => metiers.includes(m));
  // Sans répéter la catégorie, comme sur la fiche du membre (« Producteur · Producteur », 14/12).
  const metiersAffiches = metiersRanges.map((m) => libellesMetiers[m]).filter((l) => l !== libelleCategorie).slice(0, 3);
  // Un pays repris de WFG 1 en toutes lettres (« France ») reste affiché tel quel.
  const nomPays =
    PAYS.find((x) => x.code === textes.country)?.nom ??
    (textes.country === (donnees.country?.toUpperCase() ?? "") ? (donnees.country ?? "") : "");
  const lieu = [textes.city.trim(), nomPays].filter(Boolean).join(", ");
  const nomsLangues = toutesLangues.filter((l) => langues.includes(l.code)).map((l) => l.label);

  return (
    <div className={s.fiche}>
      {/* ------------------------------------------------ Le chapeau */}
      <section className={`${s.chapeau} ${p.chapeau}`} aria-label="Ton profil">
        {/* 30/12 (Sarah, d'après sa maquette) : la photo à gauche, le nom et
            les informations à droite, le lien d'invitation dessous sur toute
            la largeur. Avant, tout au centre : étiquette
            profil-avant-cadre-photo-a-gauche. */}
        <div className={p.tete}>
        <div className={p.photo}>{photo}</div>

        <div className={p.corps}>
        <div className={`${s.rang} ${p.rang}`}>
          <div className={p.noms}>
            <input
              className={`${s.titre} ${p.nom}`}
              type="text"
              aria-label="Prénom"
              placeholder="Prénom"
              autoComplete="given-name"
              {...champTexte("first_name")}
              style={{ width: `${Math.max(5, (textes["first_name"] ?? "").length + 1)}ch` }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
            />
            {/* Le nom d'un CinéFan est demandé mais ne s'affiche nulle part
                (07/12, Sarah : « mettre le nom c'est bien, même s'il ne
                s'affiche pas »). */}
            <input
              className={`${s.titre} ${p.nom}`}
              type="text"
              aria-label="Nom"
              placeholder="Nom"
              autoComplete="family-name"
              {...champTexte("last_name")}
              style={{ width: `${Math.max(5, (textes["last_name"] ?? "").length + 1)}ch` }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
            />
          </div>
          {/* L'œil ouvre la fiche, comme sur « Mes projets » (05/12). */}
          {!cinefan && <Link href={`/membres/${donnees.id}`} className={s.oeil} aria-label="Voir ma fiche" title="Voir ma fiche">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M1.5 12s3.8-7 10.5-7 10.5 7 10.5 7-3.8 7-10.5 7S1.5 12 1.5 12Z" />
              <circle cx="12" cy="12" r="3.2" />
            </svg>
          </Link>}
        </div>
        {marque("first_name") ?? marque("last_name")}
        {!cinefan && <Explication repliee={rempli.identite}>
          <p className={p.gris}>
            C&apos;est le nom que les autres membres voient. Si tu signes sous un nom de plume,
            c&apos;est lui qu&apos;il faut mettre ici.
          </p>
        </Explication>}

        <div className={p.infos}>
          {/* La ligne « Autre talent · Scénariste, … » retirée (23/12/2026, Sarah :
              « n'a plus lieu d'être ») : « Je suis… » le dit juste dessous.
              « CinéFan » retiré aussi, à sa demande le même jour. */}
          {donnees.validation_status === "en_attente" && (
            <p className={p.attente}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              En attente de validation par l&apos;équipe de la Maison des Scénaristes/WeFilmGood
            </p>
          )}
          {lieu && (
            <p className={`${profilStyles.afficheLigne} ${p.lieu}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.800 12 21 12 21Z" />
                <circle cx="12" cy="9.500" r="2.500" />
              </svg>
              {lieu}
            </p>
          )}
          {replique}
          {matchDuJour}
        </div>
        </div>
        </div>
        {invitation}
      </section>

      {/* ------------------------------------------------ Les lignes */}
      <div className={s.lignes}>
        {!cinefan && <>
        <Ligne
          titre="Je suis…"
          resume={[libelleCategorie, metiersAffiches.join(", ")].filter(Boolean).join(" · ")}
          fait={!!categorie}
          ouverte={ouverte === "categorie"}
          surClic={() => basculer("categorie")}
          marque={ouverte === "categorie" ? null : (marque("categorie") ?? marque("metiers"))}
        >
          <div className={`${p.bloc} ${bloc === "auteur" ? p.blocChoisi : ""}`}>
            <button type="button" className={p.blocTete} aria-expanded={bloc === "auteur"} onClick={ouvrirAuteur}>
              <strong>Auteur</strong>
              <span className={p.gris}>Accès immédiat, ouvert à tous pour déposer ou développer des projets.</span>
            </button>
            {bloc === "auteur" && (
              <>
                <p className={p.blocConsigne}>Précise tes domaines d&apos;écriture</p>
                <div className={p.ovales}>
                  {METIERS_D_AUTEUR.map((m) => ovale(domaines.includes(m), libellesMetiers[m] ?? m, () => choisirDomaine(m), `je-${m}`))}
                </div>
              </>
            )}
          </div>
          <div className={`${p.bloc} ${bloc === "pro" ? p.blocChoisi : ""}`}>
            <button type="button" className={p.blocTete} aria-expanded={bloc === "pro"} onClick={() => setBloc("pro")}>
              <strong>Professionnel de l&apos;industrie</strong>
              <span className={p.gris}>Vérification manuelle pour garantir le sérieux des échanges</span>
            </button>
            {bloc === "pro" && (
              <>
                <div className={p.ovales}>
                  {METIERS_PRO.map((m) => ovale(proAllume(m), libellesMetiers[m] ?? m, () => choisirPro(m), `je-${m}`))}
                </div>
                {proChoisi && (
                  <div className={s.sousChamp}>
                    {/* Texte libre, pas « url » : le serveur ajoute https:// s'il manque (10/10). */}
                    <input
                      className={s.champ}
                      type="text"
                      inputMode="url"
                      value={reference}
                      aria-label="Page IMDb ou site internet"
                      onChange={(e) => {
                        setReference(e.target.value);
                        setSignes((avant) => ({ ...avant, categorie: "" }));
                      }}
                      placeholder="Page IMDb ou site internet"
                    />
                    {/* Le « ? » remis sous le lien pro (23/12/2026, Sarah). */}
                    <Explication repliee={rempli.identite}>
                      <span className={p.gris}>
                        Obligatoire pour tous les professionnels (hors auteurs) : ta page IMDb,
                        AlloCiné, Unifrance ou site perso — de quoi montrer au moins une expérience sur un film, un court
                        métrage ou un clip. C&apos;est sur cette référence que l&apos;administration
                        valide ton profil.
                      </span>
                    </Explication>
                  </div>
                )}
              </>
            )}
          </div>
          {/* Au même endroit que « Je suis… » (22/12/2026, Sarah) : le choix
              vérifié d'abord, les autres compétences dessous, pour tous
              (23/12 : la coche verte et « non certifiées » disent la différence). */}
          {choix && <strong className={s.sousTitre}>Mes autres compétences</strong>}
          {choix && <p className={p.gris}>Activités secondaires ou en développement (non certifiées)</p>}
          {choix && (
            <div className={p.ovales}>
              {[...METIERS_D_AUTEUR, ...METIERS_PRO]
                .filter((m) => !dejaEnLigne1.includes(m))
                .map((m) => ovale(metiers.includes(m), libellesMetiers[m] ?? m, () => toucherMetier(m), m))}
            </div>
          )}
          {marque("metiers")}
          {boutonCategorie && (proChoisi || categorie) ? (
            <div className={p.pied}>
              <button
                type="button"
                className={`${formStyles.submit} ${p.bouton}`}
                disabled={envoiCategorie}
                onClick={confirmerCategorie}
              >
                Enregistrer
              </button>
            </div>
          ) : null}
          {marque("categorie")}
        </Ligne>

        <Ligne
          titre="Ton parcours"
          resume={textes.biofilmo.trim() || "3 minutes · Raconte-nous ton parcours"}
          fait={!!textes.biofilmo.trim()}
          ouverte={ouverte === "parcours"}
          surClic={() => basculer("parcours")}
          marque={
            ouverte === "parcours"
              ? null
              : (marque("biofilmo") ?? marque("societe") ?? marque("site") ?? marque("agent_name") ?? marque("linkedin") ?? marque("imdb"))
          }
        >
          <Explication repliee={rempli.parcours}>
            <p className={p.gris}>Visible par les membres connectés.</p>
          </Explication>
          <textarea
            className={s.champ}
            aria-label="Ton parcours"
            rows={6}
            placeholder={
              categorie === "auteur"
                ? "Pas d'expérience dans le cinéma ?\nC'est ton imagination qui prime.\nCe qui a de la valeur, c'est ton expérience de la vie."
                : undefined
            }
            {...champTexte("biofilmo")}
          />
          {marque("biofilmo")}

          {/* La société du producteur (14/11). */}
          {categorie === "producteur" && (
            <label className={s.sousChamp}>
              <span>Société</span>
              <input className={s.champ} type="text" maxLength={200} {...champTexte("societe")} />
              {marque("societe")}
            </label>
          )}

          {categorie === "auteur" && (
            <div className={p.question}>
              {interrupteur("site_reponse", "As-tu un site internet ?")}
              {ouiNon.site_reponse && (
                <input className={s.champ} type="text" inputMode="url" placeholder="https://" aria-label="Site internet" {...champTexte("site")} />
              )}
              {marque("site_reponse") ?? marque("site")}
            </div>
          )}

          {questionAgentConcernee(categorie, metiers.map((role_slug) => ({ role_slug }))) && (
            <div className={p.question}>
              {interrupteur("agent_reponse", "As-tu un agent ?")}
              {ouiNon.agent_reponse && (
                <input className={s.champ} type="text" placeholder="Nom de ton agent" aria-label="Nom de ton agent" {...champTexte("agent_name")} />
              )}
              {marque("agent_reponse") ?? marque("agent_name")}
            </div>
          )}

          <div className={p.question}>
            {interrupteur("reseaux_reponse", "As-tu des réseaux ou des sites professionnels ?")}
            {ouiNon.reseaux_reponse && (
              <label className={s.sousChamp}>
                <span>LinkedIn</span>
                <input
                  className={s.champ}
                  type="text"
                  inputMode="url"
                  placeholder="https://www.linkedin.com/in/…"
                  {...champTexte("linkedin")}
                />
              </label>
            )}
            {/* Le site du producteur ou de l'autre talent : ici, plus dans
                « Je suis… » (08/12, Sarah : « Le site c'est dans la partie
                suivante »). L'auteur a déjà sa question « site internet ». */}
            {ouiNon.reseaux_reponse && categorie !== "auteur" && (
              <label className={s.sousChamp}>
                <span>Site internet</span>
                <input className={s.champ} type="text" inputMode="url" placeholder="https://" {...champTexte("site")} />
              </label>
            )}
            {/* La page IMDb de l'auteur, sans obligation (08/12, Sarah : « ils
                pourraient avoir leur page imdb dans "parcours" en non
                obligatoire »). */}
            {ouiNon.reseaux_reponse && categorie === "auteur" && (
              <label className={s.sousChamp}>
                <span>Page IMDb</span>
                <input className={s.champ} type="text" inputMode="url" placeholder="https://" {...champTexte("imdb")} />
              </label>
            )}
            {marque("reseaux_reponse") ?? marque("linkedin") ?? (categorie !== "auteur" ? marque("site") : marque("imdb"))}
          </div>
        </Ligne>

        <Ligne
          titre="Langues parlées"
          resume={nomsLangues.join(", ")}
          fait={langues.length > 0}
          ouverte={ouverte === "langues"}
          surClic={() => basculer("langues")}
          marque={ouverte === "langues" ? null : marque("langues")}
        >
          <div className={p.ovales}>
            {toutesLangues
              .filter((l) => LANGUES_PRINCIPALES.includes(l.code))
              .map((l) => ovale(langues.includes(l.code), l.label, () => toucherLangue(l.code), l.code))}
            <button
              type="button"
              className={autresLangues ? p.autreOuvert : s.choix}
              aria-expanded={autresLangues}
              onClick={() => setAutresLangues((v) => !v)}
            >
              Une autre langue…
            </button>
          </div>
          {autresLangues && (
            <div className={p.ovales}>
              {toutesLangues
                .filter((l) => !LANGUES_PRINCIPALES.includes(l.code))
                .map((l) => ovale(langues.includes(l.code), l.label, () => toucherLangue(l.code), l.code))}
            </div>
          )}
          {marque("langues")}
        </Ligne>
        </>}

        {/* Les 3 films préférés du CinéFan (09/12, Sarah) : facultatif, il
            n'a ni biographie ni métier à montrer. Hors de la jauge. */}
        {cinefan && (
          <Ligne
            titre="Tes 3 films préférés"
            resume="Facultatif"
            fait={(donnees.films_preferes?.length ?? 0) >= 3}
            ouverte={ouverte === "films"}
            surClic={() => basculer("films")}
          >
            <FilmsPreferes depart={donnees.films_preferes ?? []} />
          </Ligne>
        )}

        {/* Le CinéFan inscrit sur WFG 1 avec un métier du cinéma (01/01/2027,
            Sarah : « ces profils, qui sont certainement des profils pro,
            maintenant qu'ils sont cinéphanes, ne peuvent pas être remplis
            correctement. Il n'y a pas la case bio, ni la case métier »,
            « Ajoute les cases pro »). Son parcours et sa référence, avec les
            mots du profil pro ; le titre est la phrase de son email du 31/12.
            L'administration le voit alors en tête de « Professionnels non
            validés ». Hors de la jauge. */}
        {cinefan && donnees.metiers.length > 0 && (
          <Ligne
            titre="Si le cinéma est ton métier"
            resume={metiersRanges.map((m) => libellesMetiers[m]).filter(Boolean).join(", ")}
            fait={!!textes.biofilmo.trim() && !!textes.site.trim()}
            ouverte={ouverte === "metier"}
            surClic={() => basculer("metier")}
            marque={ouverte === "metier" ? null : (marque("biofilmo") ?? marque("site"))}
          >
            <label className={s.sousChamp}>
              <span>Ton parcours</span>
              <textarea className={s.champ} rows={6} {...champTexte("biofilmo")} />
              {marque("biofilmo")}
            </label>
            <label className={s.sousChamp}>
              <span>Page IMDb ou site internet</span>
              <input className={s.champ} type="text" inputMode="url" placeholder="https://" {...champTexte("site")} />
              {marque("site")}
            </label>
            <p className={p.gris}>
              Ta page IMDb, AlloCiné, Unifrance ou site perso — de quoi montrer au moins une expérience sur un film, un court
              métrage ou un clip. C&apos;est sur cette référence que l&apos;administration valide ton profil.
            </p>
          </Ligne>
        )}

        <Ligne
          titre="CinéVibe"
          // La récompense avant les questions (23/12, Sarah : « Découvre ton
          // match du jour », « avec la petite icone floue ») : tant qu'il n'y
          // a pas les douze réponses qui donnent un match.
          resume={
            reponsesGardees >= MIN_REPONSES ? (
              ""
            ) : (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <SilhouetteFloue taille={22} flou={2.5} />
                Découvre ton match du jour
              </span>
            )
          }
          fait={reponsesGardees >= MIN_REPONSES}
          ouverte={ouverte === "cinematch"}
          surClic={() => basculer("cinematch")}
          large
        >
          {/* Refermer la ligne (ou quitter la page) pose le verrou des
              réponses (06/12, Sarah : « Oui, à la fermeture »). */}
          <TambourCineMatch questions={questions} auto apresFermeture={() => router.refresh()} surEnregistrees={setReponsesGardees} />
        </Ligne>

        <Ligne
          titre="Informations personnelles"
          resume={lieu}
          fait={!!textes.city.trim() && !!textes.country}
          ouverte={ouverte === "admin"}
          surClic={() => basculer("admin")}
          marque={
            ouverte === "admin"
              ? null
              : (marque("city") ?? marque("country") ?? marque("phone") ?? marque("annee_naissance") ?? marque("situation"))
          }
        >
          {!cinefan && <Explication repliee={rempli.identite}>
            <p className={p.gris}>
              Les informations ci-dessous sont réservées uniquement à l&apos;équipe de la Maison des
              Scénaristes/WeFilmGood afin de te joindre. Aucun talent connecté à la plateforme ne
              peut les voir.
            </p>
          </Explication>}

          <div className={s.sousChamp}>
            <span>Adresse email</span>
            <p className={p.valeur}>{donnees.email}</p>
            <Link href="/profil/adresse" className={p.lien}>
              Changer d&apos;adresse
            </Link>
          </div>

          {!cinefan && <label className={s.sousChamp}>
            <span>Téléphone (avec indicatif)</span>
            <input
              className={s.champ}
              type="tel"
              placeholder="+33 6 12 34 56 78"
              autoComplete="tel"
              {...champTexte("phone")}
            />
            {/* Texte de Sarah (18/10). */}
            <Explication repliee={rempli.identite}>
              <span className={p.gris}>
                Numéro réservé à l&apos;équipe de la Maison des Scénaristes. Utilisation
                exceptionnelle, le contact par email est prioritaire.
              </span>
            </Explication>
            {marque("phone")}
          </label>}

          <label className={s.sousChamp}>
            <span>Ville</span>
            <input className={s.champ} type="text" autoComplete="off" {...champTexte("city")} />
            {marque("city")}
          </label>

          <label className={s.sousChamp}>
            <span>Pays</span>
            <select
              className={s.champ}
              value={textes.country}
              aria-label={nomPays || "Pays"}
              onChange={async (e) => {
                const valeur = e.target.value;
                setTextes((avant) => ({ ...avant, country: valeur }));
                let retour: Retour;
                try {
                  retour = await enregistrerChampProfil("country", valeur);
                } catch {
                  retour = { ok: false };
                }
                if (retour.ok) setEnregistres((avant) => ({ ...avant, country: valeur }));
                else setTextes((avant) => ({ ...avant, country: enregistres.country ?? "" }));
                signe("country", retour);
              }}
            >
              <option value="" disabled>
                Choisir un pays
              </option>
              {PAYS.map((x) => (
                <option key={x.code} value={x.code}>
                  {x.nom}
                </option>
              ))}
            </select>
            {marque("country")}
          </label>

          {cinefan && (
            <>
              <label className={s.sousChamp}>
                <span>Année de naissance</span>
                <input
                  className={s.champ}
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="1990"
                  autoComplete="bday-year"
                  {...champTexte("annee_naissance")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                />
                {marque("annee_naissance")}
              </label>
              <label className={s.sousChamp}>
                <span>{TITRE_TRANCHE_AGE}</span>
                <select
                  className={s.champ}
                  value={trancheAge}
                  aria-label={TITRE_TRANCHE_AGE}
                  onChange={(e) => choisirTrancheAge(e.target.value)}
                >
                  <option value="">Non précisé</option>
                  {TRANCHES_AGE.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
                {marque("tranche_age")}
              </label>
            </>
          )}
        </Ligne>
      </div>
    </div>
  );
}
