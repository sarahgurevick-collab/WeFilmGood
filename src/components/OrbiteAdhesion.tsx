"use client";

import { CINECRUSH_OUVERT } from "@/lib/cinecrush-ouvert";
import Link from "next/link";
import { euros } from "@/lib/euros";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { ICONES } from "./AvantageAdhesion";
import { useLangueDuGlobe } from "@/lib/langue-globe";
import { EVENEMENT_CONTACT } from "./BoutonDevis";
import { acheterSoleils } from "@/app/adhesion/actions";
import CaseCguv from "./CaseCguv";
import styles from "./OrbiteAdhesion.module.css";
import formStyles from "./form.module.css";

/**
 * L'adhésion racontée comme la galaxie de l'accueil (05/10, idée de Sarah,
 * qui ne veut pas d'un tableau de prix classique).
 *
 * Le prix au centre, comme un soleil ; ce que l'adhésion donne tourne sur
 * le premier cercle, les services sur le second. Un clic arrête l'orbite
 * et ouvre l'explication du rond. Les explications sont les phrases de la
 * page Adhésion, reprises telles quelles.
 *
 * Le soleil a deux positions (05/10, mots de Sarah ; 7 € depuis le 11/11) : « 7 €/mois » et
 * « 0 € ». Il passe de l'une à l'autre tout seul, sans bouton (elle trouvait
 * le bouton dommage) ; un clic sur le soleil le fait aussi. À 0 €, les ronds réservés à l'adhésion payante passent en bleu
 * et rejoignent le cercle extérieur ; restent en rouge ceux qu'on garde quand
 * même. « S'il y a trop de choses à 0 €, on n'ira pas vers les 5 €. »
 *
 * Les ronds sont déplacés image par image (et non par une animation CSS),
 * pour pouvoir glisser d'un cercle à l'autre sans à-coup.
 *
 * Même construction que GalaxieAccueil : scène dessinée sur 700 × 700,
 * réduite en pourcentages. La lueur du centre et le rond qui grossit au
 * survol viennent de l'animation « Orbiting Skills » que Sarah a fournie,
 * réécrite sans Tailwind et aux couleurs du site ; les cercles sont restés
 * en pointillés, elle les préfère aux halos.
 */
const SCENE = 700;
const RAYON_ADHESION = 175;
const RAYON_SERVICES = 300;
const TAILLE_ADHESION = 72;
const TAILLE_SERVICE = 84;
const CADENCE_BULLE_MS = 2600;
// Un tour complet, en secondes : lent, c'est le choix de Sarah.
const TOUR_ADHESION_S = 110;
const TOUR_SERVICES_S = 160;
const DEPART_ADHESION = -Math.PI / 2;
const DEPART_SERVICES = -Math.PI / 6;
// Le temps que met un rond à rejoindre sa nouvelle place.
const INERTIE_S = 0.45;
// Le soleil change tout seul de position : le temps passé sur chacune.
const DUREE_ADHESION_MS = 6000;
const DUREE_ZERO_MS = 4000;

type Cercle = "adhesion" | "service";
type Mode = "adhesion" | "zero";

type Noeud = {
  id: string;
  nom: string;
  icone: keyof typeof ICONES;
  texte: string;
  /** À 0 € : le rond reste en rouge, ou passe en bleu sur le cercle extérieur. */
  aZero?: "reste" | "payant";
  /** La phrase du palier 0 €, quand elle diffère de celle de l'adhésion. */
  texteZero?: string;
  /** Le titre du palier 0 €, quand il diffère de celui de l'adhésion. */
  nomZero?: string;
  /** Le tutoriel pas à pas, déroulé dans la bulle par le bouton « Tutoriel »
   *  (textes validés par Sarah le 16/11). Sans étapes, pas de bouton. */
  tutoriel?: string[];
  /** Le film du tutoriel (/home/wfg/tutoriels/<film>.mp4), ouvert dans une
   *  bulle par-dessus la page (16/11, Sarah : « un tutoriel vidéo qui
   *  s'ouvre comme une bulle, comme les autres »). */
  film?: string;
};

const GALAXIES_ZERO =
  "La Galaxie WeFilmGood (accès limité pour les StoryPitchs et les Talents)";

// Les phrases sont celles de Sarah (06/10), au « tu » : « le tu rapproche, le
// vous met de la distance ». Un retour à la ligne (\n) fait un paragraphe.
const ADHESION_TOUS: Noeud[] = [
  {
    id: "galaxies",
    nom: "Crédit Soleil",
    nomZero: "Les Galaxies Projets - Personnages - Talents",
    icone: "gravity",
    texte:
      "Chaque jour un nouveau crédit soleil ouvre le projet de ton choix. StoryPitch, ComedyPitch, MusicPitch. Le projet reste visible dans tes favoris et les talents contactables.",
    aZero: "reste",
    texteZero: GALAXIES_ZERO,
    film: "credit-soleil",
    tutoriel: [
      "Va dans « Galaxies » et clique sur un projet.",
      "Clique sur « Ouvrir ce projet avec mon soleil du jour ».",
      "Le StoryPitch s’ouvre, tu vois l’équipe et tu peux écrire aux talents.",
      "Le projet reste dans « Mes favoris », rubrique « Projets ouverts ».",
      "Un nouveau soleil t’attend chaque jour.",
    ],
  },
  {
    id: "cinecrush",
    nom: "CinéCrush",
    icone: "coeur",
    // Adhésion : le contact du porteur en plus, en gras (11/12, Sarah : « porteur seul ») ; à 0 €, l'ancien texte.
    texte:
      "Le chrono est lancé ! Ce StoryPitch mérite toute ton attention : tu as une semaine pour le découvrir, laisser un avis en commentaires **et contacter le porteur du projet !**",
    texteZero:
      "Le chrono est lancé ! Ce StoryPitch mérite toute ton attention : tu as une semaine pour le découvrir. Laisse un avis en commentaires : ce sont de véritables tremplins magiques pour propulser les histoires !",
    aZero: "reste",
    tutoriel: [
      "Ouvre le « Menu » et choisis « CinéCrush ».",
      "Regarde le StoryPitch de la semaine.",
      "Écris ton avis dans « Ton avis sur ce StoryPitch », puis clique sur « Publier mon avis ».",
      "Pour écrire à l’équipe, clique sur le titre du projet, puis sur le portrait d’un talent et sur l’enveloppe.",
    ],
  },
  {
    id: "cinematch",
    nom: "CinéMatch",
    icone: "cercles",
    texte:
      "Découvre chaque jour qui sera le talent qui vibre sur la même longueur d’onde que toi grâce à un portrait chinois en 20 questions. **Contacte-le si tu le souhaites.**",
    texteZero:
      "Chaque jour un nouveau talent vibre sur la même longueur d’onde que toi grâce à un portrait chinois en 20 questions. Le contact coûte 1 soleil.",
    aZero: "payant",
    film: "cinematch",
    tutoriel: [
      "Ouvre le « Menu » et choisis « CinéMatch ».",
      "Réponds à au moins 12 questions « si j’étais… », puis clique sur « Enregistrer ».",
      "Découvre ton meilleur match : le pourcentage, le métier et le pays.",
      "Clique sur « Voir son profil » pour le découvrir.",
    ],
  },
  {
    id: "fiche-projet",
    nom: "Accès fiches projets & personnages",
    icone: "fiche",
    // Texte de Sarah du 16/11. L'ancien (« Ne laisse aucun scénario dans ton
    // tiroir… ») parlait de la création : voir l'historique git.
    texte:
      "Toutes les fiches projets et fiches personnages des Galaxies s’ouvrent. Tu peux y lire les Taglines et découvrir les personnages.\nEn utilisant ton crédit soleil, tu peux voir le StoryPitch (et bientôt des MusicPitchs et des ComedyPitchs), contacter l’auteur et les autres talents connectés au projet.",
    aZero: "payant",
    film: "acces-fiches",
    tutoriel: [
      "Dans « Galaxies », clique sur une carte projet.",
      "Lis la tagline, puis « Lire le résumé ».",
      "Descends jusqu’à « Les personnages » et clique sur une carte pour lire sa biographie.",
      "Avec ton soleil, ouvre le projet : le bouton ▶ lance le StoryPitch.",
      "Clique sur le portrait de l’auteur, puis sur l’enveloppe pour lui écrire.",
    ],
  },
  {
    id: "fiche-personnage",
    nom: "Création fiches projets & personnages",
    icone: "identite",
    // Les deux anciens textes réunis, projets puis personnages (Sarah, 16/11).
    texte:
      "Ne laisse aucun scénario dans ton tiroir : tes projets en développement, même anciens, sont la vitrine et la richesse de ton univers qui attise la curiosité des producteurs, inspire les comédiens (ComedyPitch) et les compositeurs (MusicPitch). Tu peux ajouter un StoryPitch pour chacun de tes projets.\nDonne vie à tes personnages avec une biographie si vibrante qu’un comédien n’aura qu’une envie… s’en emparer face caméra ! Ajoute la photo d’un inconnu ou d’une personne célèbre. Reçois une notification dès qu’un ComedyPitch est associé à ton personnage et échange avec le comédien.",
    // Créer une fiche personnage suppose une fiche projet, qui n'est jamais
    // gratuite : à 0 €, on voit les personnages, on n'en crée pas (Sarah, 05/10).
    aZero: "payant",
    film: "fiche-projet",
    tutoriel: [
      "Va dans « Mes projets », puis « + Nouvelle fiche projet ».",
      "Remplis le titre, le format, le genre, la tagline et l’image, puis clique sur « Créer ma fiche projet ».",
      "Dans « Documents », ajoute ton moodboard et ton StoryPitch : choisis la vidéo, puis « Envoyer la vidéo ».",
      "Dans « Les personnages », ajoute le portrait, le nom et quelques lignes de biographie, puis « + Ajouter un personnage ».",
      "Clique sur « Tout enregistrer ».",
    ],
  },
  {
    id: "scenariolab-spectateur",
    nom: "ScénarioLab (spectateur)",
    icone: "oeil",
    texte:
      "Glisse-toi dans les coulisses de la création : viens voir 3 ou 4 auteurs de talent réécrire leurs histoires en direct et participe à l’évolution de leurs scénarios ! (50 places maximum) **Accès gratuit pour les adhérents.**",
    texteZero:
      "Glisse-toi dans les coulisses de la création : viens voir 3 ou 4 auteurs de talent réécrire leurs histoires en direct et participe à l’évolution de leurs scénarios ! 5 € (50 places maximum)",
    aZero: "payant",
  },
];

// CinéCrush fermé (12/12, Sarah) : sa bulle sort de l'orbite (cinecrush-ouvert.ts).
const ADHESION: Noeud[] = CINECRUSH_OUVERT ? ADHESION_TOUS : ADHESION_TOUS.filter((n) => n.id !== "cinecrush");

const SERVICES: Noeud[] = [
  {
    id: "scenariolab-participant",
    nom: "ScénarioLab (participant)",
    icone: "fiole",
    texte:
      "« Propulse ton projet au niveau supérieur : challenge ton script en direct avec des scénaristes et un Script Doctor qui auront analysé ton projet. Teste instantanément tes idées face à un public professionnel ! » Un lien privé te permettra de revoir la séance de travail en vidéo et de reprendre ton projet sur de meilleures bases. Auteur participant : 150 € (LM, 3 auteurs), 120 € (CM, 4 auteurs) — durée de l’atelier : 4 h.",
  },
  {
    id: "analyse",
    nom: "Dépôt de projet + Analyse",
    icone: "nuage",
    // 60 € sans adhésion, 50 € adhérent (11/11, Sarah) ; texte du 15/11.
    texte:
      "50 € : 1 analyse de document PDF (LM : traitement de 8 à 10 pages – CM : analyse du scénario – Série : une prébible de 8 à 10 pages) + note d’intention.\nOptionnel : annexes.\nParticipation automatique aux appels à projets.\n**7 € d’avoir à utiliser sur ton prochain dépôt ou à convertir en soleils.**",
    texteZero:
      "60 € : 1 analyse de document PDF (LM : traitement de 8 à 10 pages – CM : analyse du scénario – Série : une prébible de 8 à 10 pages) + note d’intention.\nOptionnel : annexes.\nParticipation automatique aux appels à projets.",
    tutoriel: [
      "Dans ta fiche, ouvre « Documents ».",
      "Ajoute ton scénario en PDF et clique sur « Enregistrer ».",
      "Dans « Envoyer à la lecture », clique sur « Envoyer » et paie sur HelloAsso.",
      "Suis l’avancement sur ta fiche : « Projet reçu », « Lecture en cours », puis « Analyse disponible ».",
      "Clique sur « Lire l’analyse ».",
    ],
  },
  {
    id: "accompagnement",
    nom: "Accompagnement personnalisé",
    icone: "telephone",
    texte: "500 € : accompagnement personnalisé sur un projet.",
  },
  {
    id: "credits-galaxie",
    nom: "Pack Soleils",
    icone: "gravity",
    texte:
      "Pack Soleils : 5, 10 ou 20 soleils à utiliser quand tu veux, pour ouvrir d’autres projets et contacter leurs Talents.",
    // « Prix dégressif pour tous. » retiré le 11/12 (Sarah : le pourcentage sous le prix le montre).
    texteZero:
      "Pack Soleils : 5, 10 ou 20 soleils à utiliser quand tu veux, pour ouvrir d’autres projets et contacter leurs Talents.",
    film: "pack-soleils",
    tutoriel: [
      "Dans la ligne « Pack Soleils », choisis 5, 10 ou 20.",
      "Clique sur « Acheter » et paie sur HelloAsso.",
      "Tes soleils s’affichent en haut de page, à côté du ☀.",
      "Sur un projet ou un profil, clique sur « Ouvrir … avec un soleil de mon pack ».",
      "Ton soleil du jour passe toujours en premier, et ceux du pack ne se perdent pas.",
    ],
  },
];

type Rond = Noeud & { origine: Cercle };

const RONDS: Rond[] = [
  ...ADHESION.map((n) => ({ ...n, origine: "adhesion" as const })),
  ...SERVICES.map((n) => ({ ...n, origine: "service" as const })),
];

const RAYON: Record<Cercle, number> = {
  adhesion: RAYON_ADHESION,
  service: RAYON_SERVICES,
};

/** Le titre d'un rond, selon la position du soleil. */
function titre(n: Noeud, mode: Mode): string {
  return mode === "zero" && n.nomZero ? n.nomZero : n.nom;
}

/** Le cercle où se trouve un rond, selon la position du soleil. */
function cercleDe(n: Rond, mode: Mode): Cercle {
  return mode === "zero" && n.aZero === "payant" ? "service" : n.origine;
}

/** L'écart entre deux angles, ramené entre -π et π : le chemin le plus court. */
function ecart(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/**
 * Répartit des ronds sur des places libres en les faisant voyager le moins
 * possible, pour qu'ils ne se croisent pas en chemin. Au plus cinq ronds :
 * toutes les répartitions sont essayées.
 */
function repartir(angles: number[], libres: number[]): number[] {
  let meilleure: number[] = [];
  let moindre = Infinity;
  const prise = libres.map(() => false);
  const essai: number[] = [];
  const essayer = (i: number, cout: number) => {
    if (cout >= moindre) return;
    if (i === angles.length) {
      moindre = cout;
      meilleure = [...essai];
      return;
    }
    libres.forEach((libre, k) => {
      if (prise[k]) return;
      prise[k] = true;
      essai[i] = libre;
      essayer(i + 1, cout + ecart(libre - angles[i]) ** 2);
      prise[k] = false;
    });
  };
  essayer(0, 0);
  return meilleure;
}

const PLACES_ADHESION = ADHESION.map(
  (_, i) => DEPART_ADHESION + (i * 2 * Math.PI) / ADHESION.length,
);
const PLACES_SERVICES = SERVICES.map(
  (_, j) => DEPART_SERVICES + (j * 2 * Math.PI) / SERVICES.length,
);

const INDICES = RONDS.map((_, i) => i);
const RESTES = INDICES.filter(
  (i) => RONDS[i].origine === "adhesion" && RONDS[i].aZero !== "payant",
);
const PAYANTS = INDICES.filter((i) => RONDS[i].aZero === "payant");
const DES_SERVICES = INDICES.filter((i) => RONDS[i].origine === "service");

/**
 * Donne à chaque rond sa nouvelle place. L'ordre sur un cercle n'a pas de
 * sens : un rond qui change de cercle prend la place libre la plus proche
 * de l'endroit où il se trouve au moment de la bascule.
 */
function replacer(etats: Etat[], tours: Record<Cercle, number>, mode: Mode) {
  RONDS.forEach((n, i) => {
    const e = etats[i];
    const cercle = cercleDe(n, mode);
    if (cercle !== e.cercle) {
      // Même endroit de la scène, exprimé sur le nouveau cercle.
      e.angle = tours[e.cercle] + e.angle - tours[cercle];
      e.cercle = cercle;
    }
    e.cibleRayon = RAYON[cercle];
  });
  const poser = (indices: number[], libres: number[]) => {
    const places = repartir(
      indices.map((i) => etats[i].angle),
      libres,
    );
    indices.forEach((i, k) => {
      etats[i].cibleAngle = places[k];
    });
    return libres.filter((libre) => !places.includes(libre));
  };

  if (mode === "adhesion") {
    DES_SERVICES.forEach((i, j) => {
      etats[i].cibleAngle = PLACES_SERVICES[j];
    });
    poser(PAYANTS, poser(RESTES, PLACES_ADHESION));
    return;
  }
  // À 0 € : le cercle payant accueille les services et les ronds devenus
  // payants ; ceux qui restent se répartissent sur le premier cercle.
  const total = DES_SERVICES.length + PAYANTS.length;
  const pas = (2 * Math.PI) / total;
  const prises = DES_SERVICES.map((_, j) =>
    Math.round((j * total) / DES_SERVICES.length),
  );
  DES_SERVICES.forEach((i, j) => {
    etats[i].cibleAngle = DEPART_SERVICES + prises[j] * pas;
  });
  const libres: number[] = [];
  for (let c = 0; c < total; c++) {
    if (!prises.includes(c)) libres.push(DEPART_SERVICES + c * pas);
  }
  poser(PAYANTS, libres);
  RESTES.forEach((i, k) => {
    etats[i].cibleAngle = -Math.PI / 4 + (k * 2 * Math.PI) / RESTES.length;
  });
}

function deplacement(rayon: number, angle: number): string {
  const x = ((rayon * Math.cos(angle)) / SCENE) * 100;
  const y = ((rayon * Math.sin(angle)) / SCENE) * 100;
  return `translate(${x.toFixed(3)}cqw, ${y.toFixed(3)}cqw)`;
}

const PLACES_DEPART = [...PLACES_ADHESION, ...PLACES_SERVICES];

// La place de départ, écrite dans la page : elle sert avant que l'orbite
// ne se mette en mouvement. Elle ne change jamais, pour que React ne
// vienne pas corriger ce que l'animation a déplacé.
const STYLE_DEPART: CSSProperties[] = RONDS.map((n, i) => ({
  ["--taille" as string]: `${((n.origine === "adhesion" ? TAILLE_ADHESION : TAILLE_SERVICE) / SCENE) * 100}%`,
  transform: deplacement(RAYON[n.origine], PLACES_DEPART[i]),
}));

type Etat = {
  cercle: Cercle;
  angle: number;
  rayon: number;
  cibleAngle: number;
  cibleRayon: number;
};

const ICONE_TUTORIEL = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);

const ICONE_MIRA = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

/** La vidéo de la séance, offerte aux adhérents (15/11, Sarah) : ▶ vert dans un rond. */
const LECTURE = (
  <svg
    viewBox="0 0 24 24"
    width="22"
    height="22"
    className={`${styles.recapSymbole} ${styles.enveloppeVerte}`}
    aria-label="vidéo"
    role="img"
  >
    <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
    <path d="M10 8.3v7.4l6-3.7z" fill="currentColor" />
  </svg>
);

const COCHE = (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    className={styles.recapSymbole}
    aria-label="oui"
    role="img"
  >
    {/* Verte, sans rond (11/11, Sarah). */}
    <path
      d="M4.5 12.8l4.8 4.8L19.5 6.8"
      fill="none"
      stroke="#2e9e5b"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// La même enveloppe que sur la plateforme (ContactEnveloppe, fiche projet).
const ENVELOPPE = (
  <svg
    viewBox="0 0 24 24"
    width="22"
    height="22"
    className={`${styles.recapSymbole} ${styles.enveloppeVerte}`}
    aria-label="contact"
    role="img"
  >
    <rect
      x="2.5"
      y="5"
      width="19"
      height="14"
      rx="2.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M3.5 7.5 12 13.5 20.5 7.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Un nom sur deux lignes quand il porte un retour à la ligne. */
/**
 * Sous chaque explication : « Tutoriel », qui déroule les étapes dans la
 * bulle même (16/11, Sarah : « mets-les »), et la question à Mira.
 */
function ActionsBulle({
  nom,
  etapes,
  film,
  connecte,
}: {
  nom: string;
  etapes?: string[];
  film?: string;
  connecte: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  // Les films montrent l'intérieur du site : ils sont réservés aux membres
  // connectés. Un visiteur garde les étapes écrites.
  const enFilm = !!film && connecte;
  const aTutoriel = enFilm || !!etapes?.length;
  return (
    <>
      <div className={styles.actions}>
        {aTutoriel ? (
          <button
            type="button"
            className={styles.action}
            aria-expanded={ouvert}
            onClick={() => setOuvert((o) => !o)}
          >
            {ICONE_TUTORIEL}
            Tutoriel
          </button>
        ) : null}
        <button
          type="button"
          className={styles.action}
          onClick={() =>
            window.dispatchEvent(
              new CustomEvent(EVENEMENT_CONTACT, {
                detail: { message: `À propos de « ${nom} » : ` },
              }),
            )
          }
        >
          {ICONE_MIRA}
          Poser une question à Mira
        </button>
      </div>
      {ouvert && enFilm ? (
        <BulleFilm film={film!} nom={nom} onFermer={() => setOuvert(false)} />
      ) : ouvert && etapes?.length ? (
        <ol className={styles.etapes}>
          {etapes.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ol>
      ) : null}
    </>
  );
}

/** Le film du tutoriel, dans une bulle par-dessus la page. */
function BulleFilm({ film, nom, onFermer }: { film: string; nom: string; onFermer: () => void }) {
  const langue = useLangueDuGlobe();
  const fichier = langue === "en" ? `${film}-en` : film;
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFermer();
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [onFermer]);
  return createPortal(
    <div className={styles.filmVoile} onClick={onFermer}>
      <div
        className={styles.filmBulle}
        role="dialog"
        aria-label={nom}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.filmHaut}>
          <span className={styles.ficheNom}>{nom}</span>
          <button type="button" className={styles.fermer} onClick={onFermer} aria-label="Fermer">
            ×
          </button>
        </div>
        <video
          className={styles.filmVideo}
          controls
          autoPlay
          playsInline
          poster={`/tutoriels/video/${fichier}.jpg`}
          src={`/tutoriels/video/${fichier}.mp4`}
        />
      </div>
    </div>,
    document.body,
  );
}

/**
 * Le gras dans le texte d'une bulle : ce qui est entre ** ** (11/12, Sarah : « Cette partie
 * pourrait être en gras. C'est la différence avec les non adhérents »).
 */
function avecGras(texte: string) {
  return texte.split("**").map((m, i) => (i % 2 ? <strong key={i}>{m}</strong> : <Fragment key={i}>{m}</Fragment>));
}

function NomLigne({ nom }: { nom: string }) {
  const morceaux = nom.split("\n");
  return (
    <span className={morceaux.length > 1 ? styles.nomDeuxLignes : undefined}>
      {morceaux.map((m, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {m}
        </Fragment>
      ))}
    </span>
  );
}

/** Lire (l'œil) et créer sans limite (l'infini). */
const VALEUR_FICHES = {
  lire: (
    <span className={styles.fichesValeur}>
      <span className={styles.fichesOeil} role="img" aria-label="lire">
        {ICONES.oeil}
      </span>
    </span>
  ),
  creer: (
    <span className={styles.fichesValeur}>
      <span className={styles.recapInfini} role="img" aria-label="créer sans limite">
        ∞
      </span>
    </span>
  ),
};

/** Remplace ✓, ✉ et ▶ par leur dessin. */
function Symboles({ texte }: { texte: string }) {
  return (
    <>
      {texte
        .split(/(✓|✉|▶)/)
        .map((morceau, i) =>
          morceau === "✓" ? (
            <Fragment key={i}>{COCHE}</Fragment>
          ) : morceau === "✉" ? (
            <Fragment key={i}>{ENVELOPPE}</Fragment>
          ) : morceau === "▶" ? (
            <Fragment key={i}>{LECTURE}</Fragment>
          ) : (
            morceau
          ),
        )}
    </>
  );
}

type LigneRecap = {
  nom: string;
  /** Une phrase en rouge sur toute la largeur, au-dessus de la ligne, comme un chapitre. */
  accroche?: string;
  icone: keyof typeof ICONES;
  /** L'icône se montre devant le nom (lignes « À la demande »). */
  avecIcone?: boolean;
  precision?: string;
  /** Une phrase de plus, sur sa ligne, sous le nom. */
  suite?: string;
  non: string;
  nonNote?: string;
  oui: string;
  ouiNote?: string;
  /** La valeur de la carte adhésion en vert (Crédit Soleil, 15/11). */
  ouiVert?: boolean;
  /** Un seul prix, le même avec ou sans adhésion, sur les deux colonnes. */
  commun?: string;
  /** La ligne du Pack Soleils, avec son choix du nombre de crédits. */
  pack?: boolean;
  /** Les ronds de l'animation dont l'explication s'ouvre sous la ligne (11/11). */
  bulles?: string[];
  /** Avec l'adhésion, la ligne porte une enveloppe verte : le contact (15/11). */
  contact?: boolean;
  /** Une ligne des fiches : l'œil (accès, lire) ou l'infini (création) (15/11). */
  fiches?: "lire" | "creer";
};

// Le récapitulatif du pricing, avec les mots de Sarah (10/11).
const RECAP_TOUT: LigneRecap[] = [
  // CinéMatch et CinéCrush en tête des deux cartes (15/11, Sarah). À 0 €
  // ils sont ensemble, chacun sa coche ; à 7 €, chacun sa coche et son
  // enveloppe (0280 ; l'accolade retirée le 15/11).
  {
    nom: "CinéMatch",
    icone: "cercles",
    avecIcone: true,
    bulles: ["cinematch"],
    non: "✓",
    oui: "✓",
    contact: true,
  },
  {
    nom: "CinéCrush",
    icone: "coeur",
    avecIcone: true,
    bulles: ["cinecrush"],
    non: "✓",
    oui: "✓",
    contact: true,
  },
  // Les Galaxies et le Finder restent ouverts à tous ; les fiches ne
  // s'ouvrent plus sans adhésion (décision de Sarah du 12/11).
  { nom: "Galaxie de Projets et Finder", icone: "galaxie", non: "✓", oui: "✓" },
  // Les fiches sur deux lignes, chacune son icône et sa bulle, l'œil (lire)
  // et l'infini (créer) sans accolade ; plus d'accolade CinéMatch/CinéCrush
  // non plus, chaque ligne a son enveloppe (15/11, Sarah ; retour : étiquette
  // adhesion-avant-sans-accolades).
  {
    nom: "Accès fiches projets & personnages",
    icone: "fiche",
    avecIcone: true,
    bulles: ["fiche-projet"],
    non: "✕",
    oui: "",
    fiches: "lire",
  },
  {
    nom: "Création fiches projets & personnages",
    icone: "identite",
    avecIcone: true,
    bulles: ["fiche-personnage"],
    non: "✕",
    oui: "",
    fiches: "creer",
  },
  // Trois chapitres en rouge (11/11, mots de Sarah) : tous les jours,
  // chaque semaine, à la demande.
  {
    nom: "Crédit Soleil",
    icone: "gravity",
    avecIcone: true,
    bulles: ["galaxies"],
    non: "✕",
    // « 1 / jour » et l'enveloppe en vert, sans coche ni accroche (15/11, Sarah ; retour : étiquette adhesion-avant-soleil-1-jour).
    oui: "1 / jour ✉",
    ouiVert: true,
  },
  {
    nom: "ScénarioLab",
    icone: "oeil",
    avecIcone: true,
    bulles: ["scenariolab-spectateur"],
    precision: "Spectateur",
    // « 5 € » seul ; à 7 €, une coche verte (accès gratuit) et ▶ vert
    // (la vidéo de la séance, offerte) (15/11, Sarah).
    non: "5 €",
    oui: "✓ ▶",
  },
  {
    nom: "Dépôt de projet + Analyse",
    icone: "nuage",
    avecIcone: true,
    bulles: ["analyse"],
    non: "60 €",
    oui: "50 €",
    // L'avoir du dépôt (11/12, Sarah : « on a oublié de mentionner les 7 € de crédit ajouté au 50 € »).
    ouiNote: "+ 7 € d’avoir",
  },
  {
    nom: "Accompagnement personnalisé",
    icone: "telephone",
    avecIcone: true,
    bulles: ["accompagnement"],
    non: "",
    oui: "",
    commun: "500 €",
  },
  {
    nom: "Pack Soleils",
    icone: "gravity",
    non: "",
    oui: "",
    pack: true,
    bulles: ["credits-galaxie"],
  },
  {
    nom: "ScénarioLab",
    icone: "fiole",
    avecIcone: true,
    bulles: ["scenariolab-participant"],
    precision: "participant",
    non: "",
    oui: "",
    // 150 € en LM, 120 € en CM, sur deux lignes (15/11, Sarah).
    commun: "120 € Court Métrage\n150 € Long Métrage",
  },
];

// CinéCrush fermé (12/12, Sarah) : sa ligne sort du récapitulatif.
const RECAP: LigneRecap[] = CINECRUSH_OUVERT ? RECAP_TOUT : RECAP_TOUT.filter((l) => !l.bulles?.includes("cinecrush"));

// La grille dégressive des adhérents : 3,50 € le soleil au départ (Sarah, 09/12 ; le 08/12 : 2,50 € ; avant : 22, 40, 70 €) ; les non-adhérents paient 5 € le soleil (décision du 10/11).
// Sans adhésion : 25, 45, 80 €, dégressif aussi (Sarah, 10/12).
const GRILLE_CREDITS: { nombre: number; prix: number; sans: number }[] = [
  { nombre: 5, prix: 17.5, sans: 25 },
  { nombre: 10, prix: 30, sans: 45 },
  { nombre: 20, prix: 50, sans: 80 },
];


// Les boutons des cartes : ceux de la plateforme (contour, point qui
// remplit au survol, flèche), rouge pour l'adhésion, bleu pour 0 € (15/11).
const ROUGE_BOUTON = { "--engagement": "#da2c25", "--engagement-texte": "#ffffff" } as React.CSSProperties;
const BLEU_BOUTON = { "--engagement": "#3b8ef5", "--engagement-texte": "#ffffff" } as React.CSSProperties;

const ETIQUETTE: Record<Cercle, string> = {
  adhesion: "Adhésion",
  service: "Services",
};

export default function OrbiteAdhesion({
  motsCles = 0,
  connecte = false,
  adherent = false,
}: {
  motsCles?: number;
  /** A-t-on un profil (connecté) ? Change le bouton de la carte à 0 €. */
  connecte?: boolean;
  /** Adhésion active : le bouton « Acheter » du Pack Soleils est dans la colonne de son prix (16/11). */
  adherent?: boolean;
}) {
  const [mode, setMode] = useState<Mode>("adhesion");
  const [choix, setChoix] = useState<Rond | null>(null);
  const [nombreCredits, setNombreCredits] = useState(5);
  // Arrivée par un lien « Pack Soleils » (/adhesion#pack-soleils) : on amène la ligne du pack
  // au milieu de l'écran (11/12, Sarah : « j'arrive sur la page adhésion », en haut).
  useEffect(() => {
    if (window.location.hash !== "#pack-soleils") return;
    const t = window.setTimeout(() => {
      document.getElementById("pack-soleils")?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 400);
    return () => window.clearTimeout(t);
  }, []);
  // La ligne du tableau dont l'explication est ouverte (11/11).
  const [bulle, setBulle] = useState<string | null>(null);
  // Le « ? » des explications, comme partout sur le site (11/12, Sarah : « les explications sont
  // partout données avec un ? […] ce serait bien d'avoir le même système ici, quitte à l'avoir en
  // double »). Le clic sur l'icône ou le nom ouvre toujours la bulle. Pas de halo rouge ici
  // (11/12, Sarah : « Les ? sont partout et on comprend très bien sans cela »).
  const aide = (ouverte: boolean) => {
    return (
      <span className={`${styles.aide} ${ouverte ? styles.aideOuverte : ""}`} aria-hidden="true">
        ?
      </span>
    );
  };
  // L'explication s'ouvre sous sa ligne : si elle sort de l'écran, la page
  // descend jusqu'à elle (15/11, Sarah : le Crédit Soleil, en bas de l'écran,
  // semblait ne pas s'ouvrir).
  useEffect(() => {
    if (!bulle) return;
    const id = requestAnimationFrame(() => {
      document
        .querySelector("[data-bulle-ouverte]")
        ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    return () => cancelAnimationFrame(id);
  }, [bulle]);
  const [vedette, setVedette] = useState(0);
  const enVedette = choix ? null : RONDS[vedette].id;

  const elements = useRef<(HTMLDivElement | null)[]>([]);
  // L'angle de chaque cercle, et pour chaque rond sa place sur le sien.
  const tours = useRef<Record<Cercle, number>>({ adhesion: 0, service: 0 });
  const etats = useRef<Etat[]>(
    RONDS.map((n, i) => ({
      cercle: n.origine,
      angle: PLACES_DEPART[i],
      rayon: RAYON[n.origine],
      cibleAngle: PLACES_DEPART[i],
      cibleRayon: RAYON[n.origine],
    })),
  );
  const survol = useRef(false);
  const arret = useRef(false);

  useEffect(() => {
    arret.current = choix !== null;
  }, [choix]);

  // Sur téléphone, les noms ne tiennent pas tous : chaque rond se présente
  // à tour de rôle, comme sur l'accueil.
  useEffect(() => {
    if (choix) return;
    const minuteur = setInterval(
      () => setVedette((v) => (v + 1) % RONDS.length),
      CADENCE_BULLE_MS,
    );
    return () => clearInterval(minuteur);
  }, [choix]);

  // Le soleil passe tout seul d'une position à l'autre. Il attend tant que
  // la souris est sur l'orbite ou qu'une explication est ouverte.
  useEffect(() => {
    if (choix) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const duree = mode === "zero" ? DUREE_ZERO_MS : DUREE_ADHESION_MS;
    let ecoule = 0;
    const minuteur = setInterval(() => {
      if (survol.current) return;
      ecoule += 500;
      if (ecoule >= duree) setMode((m) => (m === "zero" ? "adhesion" : "zero"));
    }, 500);
    return () => clearInterval(minuteur);
  }, [mode, choix]);

  // La bascule : chaque rond reçoit sa nouvelle place, et y glisse.
  useEffect(() => {
    replacer(etats.current, tours.current, mode);
  }, [mode]);

  useEffect(() => {
    const immobile = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const vitesseAdhesion = immobile ? 0 : (2 * Math.PI) / TOUR_ADHESION_S;
    const vitesseServices = immobile ? 0 : (2 * Math.PI) / TOUR_SERVICES_S;
    let image = 0;
    let avant = performance.now();

    const avancer = (maintenant: number) => {
      const dt = Math.min((maintenant - avant) / 1000, 0.1);
      avant = maintenant;
      if (!survol.current && !arret.current) {
        tours.current.adhesion += vitesseAdhesion * dt;
        tours.current.service -= vitesseServices * dt;
      }
      const part = immobile ? 1 : 1 - Math.exp(-dt / INERTIE_S);
      etats.current.forEach((e, i) => {
        e.angle += ecart(e.cibleAngle - e.angle) * part;
        e.rayon += (e.cibleRayon - e.rayon) * part;
        const element = elements.current[i];
        if (element)
          element.style.transform = deplacement(
            e.rayon,
            tours.current[e.cercle] + e.angle,
          );
      });
      image = requestAnimationFrame(avancer);
    };

    image = requestAnimationFrame(avancer);
    return () => cancelAnimationFrame(image);
  }, []);

  const basculer = (vers: Mode) => {
    setChoix(null);
    setMode(vers);
  };

  // La Galaxie et le Finder sur une seule ligne (11/11), avec le nombre de
  // thèmes du nuage quand il est connu.
  const lignes: LigneRecap[] = RECAP.map((l) =>
    l.icone === "galaxie"
      ? {
          ...l,
          precision:
            motsCles > 0
              ? `recherche et nuage de ${motsCles.toLocaleString("fr-FR")} thèmes`
              : "recherche et nuage de mots-clés",
        }
      : l,
  );
  const prixAdherent =
    GRILLE_CREDITS.find((g) => g.nombre === nombreCredits)?.prix ?? 0;
  const prixSansAdhesion =
    GRILLE_CREDITS.find((g) => g.nombre === nombreCredits)?.sans ?? 0;

  // La réduction du pack choisi par rapport au prix du soleil dans le plus petit pack
  // (11/12, Sarah : « rajouter le % de réduction dans le pack à chaque fois »).
  const reductionPack = (plan: "oui" | "non") => {
    const cle = plan === "oui" ? "prix" : "sans";
    const base = GRILLE_CREDITS[0][cle] / GRILLE_CREDITS[0].nombre;
    const pack = GRILLE_CREDITS.find((g) => g.nombre === nombreCredits);
    return pack ? Math.round((1 - pack[cle] / pack.nombre / base) * 100) : 0;
  };

  const couleurChoix = choix ? cercleDe(choix, mode) : "adhesion";

  // Le récapitulatif en deux cartes de tarif, à la manière de Brevo (15/11,
  // Sarah) : « Sans adhésion » ne garde que ce qui est possible sans adhésion ;
  // « Adhésion annuelle » garde tout. Une ligne présente des deux côtés se
  // trouve à la même hauteur dans les deux cartes. Retour : étiquette git
  // adhesion-avant-lignes-alignees (cartes d'avant), puis
  // adhesion-avant-deux-cartes (tableau).
  const enteteCarte = (plan: "non" | "oui") => (
    <div
      key={`entete-${plan}`}
      className={`${styles.cellule} ${styles.celluleEntete} ${plan === "oui" ? styles.droite : styles.gauche}`}
    >
      <span className={styles.planNom}>
        {plan === "oui" ? "Adhésion annuelle" : "Sans adhésion"}
      </span>
      <span className={styles.planPrix}>
        {plan === "oui" ? (
          <>
            7 €<span className={styles.planUnite}>/mois</span>
          </>
        ) : (
          "0 €"
        )}
      </span>
      {/* La ligne « ou 75 €/an (-10%) » existe aussi à gauche, invisible : les deux
          boutons tombent ainsi à la même hauteur. */}
      <small className={plan === "oui" ? undefined : styles.reserve} aria-hidden={plan !== "oui"}>
        ou 75 €/an (-10%)
      </small>
      {/* Les boutons (15/11, mots de Sarah) : « J'adhère » à 7 € ; à 0 €,
          « J'explore les Galaxies » avec un profil, « Je crée mon profil » sans. */}
      {plan === "oui" ? (
        // Choix du paiement (au mois ou à l'année), puis HelloAsso (15/11).
        // Sans profil, on passe d'abord par la connexion.
        <Link
          href={connecte ? "/adhesion/choix" : `/connexion?next=${encodeURIComponent("/adhesion/choix")}`}
          className={`${formStyles.submitWide} ${styles.boutonCarte}`}
          style={ROUGE_BOUTON}
        >
          J’adhère
        </Link>
      ) : connecte ? (
        <Link href="/galaxies" className={`${formStyles.submitWide} ${styles.boutonCarte}`} style={BLEU_BOUTON}>
          J’explore les Galaxies
        </Link>
      ) : (
        <Link href="/connexion" className={`${formStyles.submitWide} ${styles.boutonCarte}`} style={BLEU_BOUTON}>
          Je crée mon profil
        </Link>
      )}
    </div>
  );

  const celluleLigne = (plan: "non" | "oui", l: LigneRecap, dernier: boolean) => {
    const cote = plan === "oui" ? styles.droite : styles.gauche;
    const groupe = plan === "oui" && !!l.contact;
    const classe = `${styles.cellule} ${cote} ${dernier ? styles.derniere : ""} ${groupe ? styles.avecAccolade : ""}`;
    if (plan === "non" && l.non === "✕") {
      return <div key={`${plan}-${l.nom}-${l.precision ?? ""}`} className={`${classe} ${styles.vide}`} aria-hidden="true" />;
    }
    const cle = `${plan}-${l.nom}-${l.precision ?? ""}`;
    const ronds = (l.bulles ?? [])
      .map((id) => RONDS.find((r) => r.id === id))
      .filter((r): r is Rond => !!r);
    const ouverte = bulle === cle;
    const nom = ronds.length ? (
      <button
        type="button"
        className={styles.recapBouton}
        aria-expanded={ouverte}
        onClick={() => setBulle(ouverte ? null : cle)}
      >
        <span
          className={`${styles.recapIcone} ${styles.recapRond} ${styles[ronds[0].origine]}`}
        >
          {ICONES[l.icone]}
        </span>
        <NomLigne nom={l.nom} />
        {aide(ouverte)}
      </button>
    ) : (
      <>
        {l.avecIcone && <span className={styles.recapIcone}>{ICONES[l.icone]}</span>}
        <NomLigne nom={l.nom} />
      </>
    );
    const valeur = l.pack ? (
      <>
          <strong>{euros(plan === "oui" ? prixAdherent : prixSansAdhesion)} €</strong>
          {reductionPack(plan) > 0 && <small>− {reductionPack(plan)} %</small>}
        </>
    ) : l.fiches && plan === "oui" ? (
      VALEUR_FICHES[l.fiches]
    ) : l.commun ? (
      <strong>{l.commun}</strong>
    ) : (
      <>
        <strong className={plan === "oui" && l.oui === "∞" ? styles.recapInfini : plan === "oui" && l.ouiVert ? styles.valeurVerte : undefined}>
          <Symboles texte={plan === "oui" ? l.oui : l.non} />
          {/* L'enveloppe du contact, sur chaque ligne. */}
          {groupe && <span className={styles.enveloppeLigne}>{ENVELOPPE}</span>}
        </strong>
        {(plan === "oui" ? l.ouiNote : l.nonNote) && (
          <small>{plan === "oui" ? l.ouiNote : l.nonNote}</small>
        )}
      </>
    );
    return (
      <div key={cle} className={classe} id={l.pack && plan === (adherent ? "oui" : "non") ? "pack-soleils" : undefined}>
        {l.accroche && <p className={styles.planAccroche}>{l.accroche}</p>}
        <div className={styles.planLigneCorps}>
          <div className={styles.planLigneNom}>
            {nom}
            {l.precision && <em> ({l.precision})</em>}
            {l.suite && <small>{l.suite}</small>}
            {l.pack && (
              <select
                aria-label="Nombre de crédits"
                className={styles.recapSelect}
                value={nombreCredits}
                onChange={(e) => setNombreCredits(Number(e.target.value))}
              >
                {GRILLE_CREDITS.map((g) => (
                  <option key={g.nombre} value={g.nombre}>
                    {g.nombre} {g.nombre > 1 ? "crédits" : "crédit"}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className={styles.planValeur}>{valeur}</div>
        </div>
        {/* Acheter le Pack Soleils (16/11) : dans la colonne de son prix —
            adhérent à 7 €, sinon à 0 €. Sans profil : la connexion d'abord. */}
        {l.pack && (plan === "oui") === adherent && (
          connecte ? (
            <form action={acheterSoleils} className={styles.packAchat}>
              <input type="hidden" name="nombre" value={nombreCredits} />
              <CaseCguv style={{ margin: "0 0 8px" }} />
              <button type="submit" className={`${formStyles.submitWide} ${styles.boutonCarte}`} style={plan === "oui" ? ROUGE_BOUTON : BLEU_BOUTON}>
                Acheter
              </button>
            </form>
          ) : (
            <Link href="/connexion?next=/adhesion" className={`${formStyles.submitWide} ${styles.boutonCarte} ${styles.packAchat}`} style={BLEU_BOUTON}>
              Acheter
            </Link>
          )
        )}
        {ouverte && (
          <div className={styles.planBulle} data-bulle-ouverte>
            {ronds.map((r) => (
                            <div
                              key={r.id}
                              className={`${styles.fiche} ${styles.ficheTableau}`}
                            >
                              <div className={styles.ficheHaut}>
                                <span
                                  className={`${styles.ficheIcone} ${styles[r.origine]}`}
                                >
                                  {ICONES[r.icone]}
                                </span>
                                <div className={styles.ficheNoms}>
                                  <span
                                    className={`${styles.ficheEtiquette} ${styles[r.origine]}`}
                                  >
                                    {ETIQUETTE[r.origine]}
                                  </span>
                                  <span className={styles.ficheNom}>{r.nom}</span>
                                </div>
                                <button
                                  type="button"
                                  className={styles.fermer}
                                  onClick={() => setBulle(null)}
                                  aria-label="Fermer"
                                >
                                  ×
                                </button>
                              </div>
                              <div className={styles.ficheTexte}>
                                {/* Les deux textes, comme les deux colonnes
                                    (11/11, Sarah). Le Crédit Soleil n'en a
                                    qu'un : sans adhésion, il n'existe pas. */}
                                {/* Chaque colonne, son texte seul (15/11, Sarah). */}
                                {(plan === "non" && r.texteZero && r.id !== "galaxies"
                                  ? r.texteZero
                                  : r.texte
                                ).split("\n").map((ligne, i) => <p key={i}>{avecGras(ligne)}</p>)}
                              </div>
                              <ActionsBulle nom={r.nom} etapes={r.tutoriel} film={r.film} connecte={connecte} />
                            </div>
                          ))}
          </div>
        )}
      </div>
    );
  };

  // Les services « à la demande » (15/11, Sarah) : valables avec ou sans
  // adhésion, ils forment un troisième bloc sous les deux cartes, sur toute
  // leur largeur ; chaque prix tombe sous la carte qui le concerne.
  // L'analyse puis le Pack Soleils passent dans les deux cartes (15/11, Sarah ;
  // retour : étiquettes adhesion-avant-analyse-dans-cartes, adhesion-avant-pack-dans-cartes).
  const NOMS_SERVICES = [
    "Accompagnement personnalisé",
    "ScénarioLab",
  ];
  // Le ScénarioLab spectateur va dans les cartes : son prix change selon
  // l'adhésion (15/11, Sarah ; retour : étiquette adhesion-avant-spectateur-dans-cartes).
  const estService = (l: LigneRecap) =>
    NOMS_SERVICES.includes(l.nom) && l.precision !== "Spectateur";
  const lignesCartes = lignes.filter((l) => !estService(l));
  const lignesServices = lignes.filter(estService);

  const ligneService = (l: LigneRecap) => {
    const cle = `service-${l.nom}-${l.precision ?? ""}`;
    const ronds = (l.bulles ?? [])
      .map((id) => RONDS.find((r) => r.id === id))
      .filter((r): r is Rond => !!r);
    const ouverte = bulle === cle;
    const nom = ronds.length ? (
      <button
        type="button"
        className={styles.recapBouton}
        aria-expanded={ouverte}
        onClick={() => setBulle(ouverte ? null : cle)}
      >
        <span
          className={`${styles.recapIcone} ${styles.recapRond} ${styles[ronds[0].origine]}`}
        >
          {ICONES[l.icone]}
        </span>
        <NomLigne nom={l.nom} />
        {aide(ouverte)}
      </button>
    ) : (
      <>
        {l.avecIcone && <span className={styles.recapIcone}>{ICONES[l.icone]}</span>}
        <NomLigne nom={l.nom} />
      </>
    );
    const valeur = (plan: "non" | "oui") =>
      l.pack ? (
        <>
          <strong>{euros(plan === "oui" ? prixAdherent : prixSansAdhesion)} €</strong>
          {reductionPack(plan) > 0 && <small>− {reductionPack(plan)} %</small>}
        </>
      ) : (
        <>
          <strong>
            <Symboles texte={plan === "oui" ? l.oui : l.non} />
          </strong>
          {(plan === "oui" ? l.ouiNote : l.nonNote) && (
            <small>{plan === "oui" ? l.ouiNote : l.nonNote}</small>
          )}
        </>
      );
    return (
      <div key={cle} className={styles.service}>
        <div className={styles.serviceNom}>
          {nom}
          {l.precision && <em> ({l.precision})</em>}
          {l.suite && <small>{l.suite}</small>}
          {l.pack && (
            <select
              aria-label="Nombre de crédits"
              className={styles.recapSelect}
              value={nombreCredits}
              onChange={(e) => setNombreCredits(Number(e.target.value))}
            >
              {GRILLE_CREDITS.map((g) => (
                <option key={g.nombre} value={g.nombre}>
                  {g.nombre} {g.nombre > 1 ? "crédits" : "crédit"}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className={styles.serviceValeurs}>
          {l.commun ? (
            <div className={`${styles.serviceValeur} ${styles.serviceCommune}`}>
              <strong>
                <NomLigne nom={l.commun} />
              </strong>
            </div>
          ) : (
            <>
              <div className={styles.serviceValeur}>{valeur("non")}</div>
              <div className={styles.serviceValeur}>{valeur("oui")}</div>
            </>
          )}
        </div>
        {ouverte && (
          <div className={styles.planBulle} data-bulle-ouverte>
            {ronds.map((r) => (
                            <div
                              key={r.id}
                              className={`${styles.fiche} ${styles.ficheTableau}`}
                            >
                              <div className={styles.ficheHaut}>
                                <span
                                  className={`${styles.ficheIcone} ${styles[r.origine]}`}
                                >
                                  {ICONES[r.icone]}
                                </span>
                                <div className={styles.ficheNoms}>
                                  <span
                                    className={`${styles.ficheEtiquette} ${styles[r.origine]}`}
                                  >
                                    {ETIQUETTE[r.origine]}
                                  </span>
                                  <span className={styles.ficheNom}>{r.nom}</span>
                                </div>
                                <button
                                  type="button"
                                  className={styles.fermer}
                                  onClick={() => setBulle(null)}
                                  aria-label="Fermer"
                                >
                                  ×
                                </button>
                              </div>
                              <div className={styles.ficheTexte}>
                                {/* Les deux textes, comme les deux colonnes (11/11, Sarah). */}
                                {r.texteZero && r.id !== "galaxies" ? (
                                  <>
                                    <p>
                                      <strong>Sans adhésion :</strong>{" "}
                                      {r.texteZero}
                                    </p>
                                    <p>
                                      <strong>Adhésion :</strong> {avecGras(r.texte)}
                                    </p>
                                  </>
                                ) : (
                                  r.texte.split("\n").map((ligne, i) => (
                                    <p key={i}>{avecGras(ligne)}</p>
                                  ))
                                )}
                              </div>
                              <ActionsBulle nom={r.nom} etapes={r.tutoriel} film={r.film} connecte={connecte} />
                            </div>
                          ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className={styles.orbite}>
      <div className={styles.cadreScene}>
        <div
          className={styles.scene}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") survol.current = true;
          }}
          onPointerLeave={() => {
            survol.current = false;
          }}
        >
          <svg
            className={styles.cercles}
            viewBox="0 0 700 700"
            aria-hidden="true"
          >
            <circle cx="350" cy="350" r={RAYON_ADHESION} />
            <circle cx="350" cy="350" r={RAYON_SERVICES} />
          </svg>

          <button
            type="button"
            className={styles.centre}
            onClick={() => basculer(mode === "zero" ? "adhesion" : "zero")}
          >
            {mode === "zero" ? (
              <span key="zero" className={styles.prix}>
                0 €
              </span>
            ) : (
              <span key="adhesion" className={styles.prix}>
                7 €<span className={styles.parMois}>/mois</span>
              </span>
            )}
          </button>

          {RONDS.map((n, i) => {
            const couleur = cercleDe(n, mode);
            return (
              <div
                key={n.id}
                ref={(element) => {
                  elements.current[i] = element;
                }}
                className={styles.place}
                style={STYLE_DEPART[i]}
              >
                <button
                  type="button"
                  className={`${styles.noeud} ${styles[couleur]} ${choix?.id === n.id ? styles.choisi : ""}`}
                  onClick={() => setChoix(n)}
                  aria-label={titre(n, mode)}
                >
                  {ICONES[n.icone]}
                </button>
                <span
                  className={`${styles.nom} ${enVedette === n.id ? styles.enVedette : ""}`}
                  aria-hidden="true"
                >
                  {titre(n, mode)}
                </span>
              </div>
            );
          })}

          {choix && (
            <div
              className={styles.fiche}
              role="dialog"
              aria-label={titre(choix, mode)}
            >
              <div className={styles.ficheHaut}>
                <span
                  className={`${styles.ficheIcone} ${styles[couleurChoix]}`}
                >
                  {ICONES[choix.icone]}
                </span>
                <div className={styles.ficheNoms}>
                  <span
                    className={`${styles.ficheEtiquette} ${styles[couleurChoix]}`}
                  >
                    {ETIQUETTE[couleurChoix]}
                  </span>
                  <span className={styles.ficheNom}>{titre(choix, mode)}</span>
                </div>
                <button
                  type="button"
                  className={styles.fermer}
                  onClick={() => setChoix(null)}
                  aria-label="Fermer"
                >
                  ×
                </button>
              </div>
              <div className={styles.ficheTexte}>
                {(mode === "zero" && choix.texteZero
                  ? choix.texteZero
                  : choix.texte
                )
                  .split("\n")
                  .map((ligne, i) => (
                    <p key={i}>{avecGras(ligne)}</p>
                  ))}
              </div>
              <ActionsBulle key={choix.id} nom={titre(choix, mode)} etapes={choix.tutoriel} film={choix.film} connecte={connecte} />
            </div>
          )}
        </div>


        <div className={styles.recap}>
          <h2 className={styles.recapTitre}>Récapitulatif du pricing</h2>
          <div
            className={`${styles.plans} ${styles.sansAccolade}`}
            style={{ "--lignes": lignesCartes.length + 1 } as React.CSSProperties}
          >
            {enteteCarte("non")}
            {lignesCartes.map((l, i) => celluleLigne("non", l, i === lignesCartes.length - 1))}
            {enteteCarte("oui")}
            {lignesCartes.map((l, i) => celluleLigne("oui", l, i === lignesCartes.length - 1))}
          </div>

          <div className={styles.services}>
            {/* Plus de « Sans adhésion » / « Adhésion annuelle » : ces services
                ont le même prix pour tous (15/11, Sarah). */}
            {lignesServices.map(ligneService)}
          </div>
        </div>
      </div>
        </section>
  );
}
