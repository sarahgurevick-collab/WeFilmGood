"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import BoutonInverse from "@/components/BoutonInverse";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import formStyles from "@/components/form.module.css";
import NuageDisque from "@/components/NuageDisque";
import { createClient } from "@/lib/supabase/client";
import { useLangueDuGlobe } from "@/lib/langue-globe";
import CarteMatch from "./CarteMatch";
import { POSTURES, TECHNIQUES } from "./formes";
import type { Match } from "./match";
import styles from "./mots-cles-auteur.module.css";

// Plus de limite au nombre de mots par thème (05/12/2026, Sarah : « Ne garde
// pas cette limite. On verra à l'utilisation s'il y a des abus ») ; la règle
// du 07/11 était dix par thème.
/** Combien de mots le nuage montre, réglable au − et au +, comme le nuage du Finder. */
// Le nuage s'ouvre avec le plus de mots (05/12, Sarah : « par défaut en ++++ et laisser
// l'auteur faire − s'il ne voit rien ») ; c'était 80.
const DEFAUT = 200;
const PAS = 20;
const MIN = 20;
const MAX = 200;

type CleNuage = "styles" | "sujets" | "univers";
/** Les trois nuages lus en base (fonction nuages_mots_cles_fiche) : [mot, nombre de fiches sur WFG 1, mot anglais]. */
export type Nuages = Partial<Record<CleNuage, [string, number, (string | null)?][]>>;
/** Un mot proposé pendant la frappe, avec son thème (null s'il n'est pas encore classé) et son anglais. */
type Suggestion = { label: string; theme: string | null; label_en?: string | null };
/** Un mot déjà choisi, tel qu'il arrive de la base : le français, son thème, son anglais. */
export type MotInitial = { mot: string; theme: string | null; motEn?: string | null; enAttente?: boolean };

/** Les trois thèmes (07/11/2026, Sarah) ; en anglais quand le globe l'est (08/11). */
const THEMES: { cle: CleNuage; titre: string; titreEn: string }[] = [
  { cle: "styles", titre: "Sous-genres & styles", titreEn: "Sub-genres & styles" },
  { cle: "sujets", titre: "Sujets & personnages", titreEn: "Subjects & characters" },
  { cle: "univers", titre: "Univers & Lieux", titreEn: "Worlds & places" },
];

/**
 * Les deux crans de plus de la roue (04/12/2026, Sarah : « une roue à 5
 * crans », « y inclure documentaire / fiction et technique ») : fiction ou
 * documentaire (un seul choix) et la technique (au moins une). Ce ne sont pas
 * des mots-clés : ils restent rangés dans leurs cases de la fiche, la page qui
 * affiche l'outil les enregistre (surChange). Sans cette propriété, la roue
 * garde ses trois thèmes.
 */
export type Formes = {
  posture: string;
  techniques: string[];
  surChange: (posture: string, techniques: string[]) => void;
};
type CleCran = CleNuage | "posture" | "technique";
const CRANS_FORMES: { cle: CleCran; titre: string; titreEn: string }[] = [
  { cle: "posture", titre: "Fiction ou documentaire", titreEn: "Fiction or documentary" },
  { cle: "technique", titre: "Technique", titreEn: "Technique" },
];

const cleDe = (mot: string) =>
  mot
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/**
 * Une proposition écrite comme les autocomplétions qu'on connaît ailleurs (05/12,
 * Sarah) : les lettres tapées en noir, le reste du mot en gris. Accents et
 * majuscules ne comptent pas pour trouver les lettres tapées.
 */
/**
 * La barre qui écrit toute seule (05/12, Sarah) : chaque phrase s'écrit lettre
 * par lettre, reste un instant, s'efface, puis la suivante. La première (la
 * phrase du thème) en rouge quand le thème n'a pas ses trois mots, les
 * exemples en gris.
 */
function MachineAEcrire({ phrases, premiereRouge }: { phrases: string[]; premiereRouge: boolean }) {
  const [etat, setEtat] = useState({ i: 0, n: 0, sens: 1, pause: 0 });
  useEffect(() => {
    const t = setInterval(
      () =>
        setEtat(({ i, n, sens, pause }) => {
          if (pause > 0) return { i, n, sens, pause: pause - 1 };
          const longueur = phrases[i]?.length ?? 0;
          const suite = n + sens;
          if (suite >= longueur) return { i, n: longueur, sens: -1, pause: i === 0 ? 28 : 18 };
          if (suite <= 0) return { i: (i + 1) % phrases.length, n: 0, sens: 1, pause: 3 };
          return { i, n: suite, sens, pause: 0 };
        }),
      55,
    );
    return () => clearInterval(t);
  }, [phrases.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const phrase = phrases[etat.i] ?? "";
  return (
    <span
      className={`${styles.machine} ${etat.i === 0 && premiereRouge ? styles.machineRouge : ""} notranslate`}
      translate="no"
      aria-hidden="true"
    >
      {phrase.slice(0, etat.n)}
      <span className={styles.curseur} />
    </span>
  );
}

/** « 3 sous-genres ou styles minimum » : la phrase nomme le thème en cours (05/12, Sarah). */
const MINIMUM_DU_THEME: Record<"styles" | "sujets" | "univers", string> = {
  styles: "sous-genres ou styles",
  sujets: "sujets ou personnages",
  univers: "univers ou lieux",
};

const MINIMUM_DU_THEME_EN: Record<"styles" | "sujets" | "univers", string> = {
  styles: "subgenres or styles",
  sujets: "subjects or characters",
  univers: "worlds or places",
};

const simple = (c: string) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function enSurbrillance(mot: string, tape: string) {
  const q = simple(tape.trim());
  const i = q ? [...mot].map(simple).join("").indexOf(q) : -1;
  // Un mot dont une lettre change de longueur en perdant son accent : tout en gris.
  if (i < 0 || [...mot].map(simple).join("").length !== mot.length) return <span className={styles.reste}>{mot}</span>;
  return (
    <>
      {i > 0 && <span className={styles.reste}>{mot.slice(0, i)}</span>}
      <span className={styles.tape}>{mot.slice(i, i + q.length)}</span>
      {i + q.length < mot.length && <span className={styles.reste}>{mot.slice(i + q.length)}</span>}
    </>
  );
}

/**
 * Les mots-clés choisis par l'auteur (07/11/2026, Sarah), présentés comme le
 * Finder. Chaque mot appartient à un des trois thèmes (Sarah : « j'ai besoin
 * d'avoir des mots clés dans ces 3 catégories ») : le bouton passe d'un thème
 * à l'autre, le nuage du Finder (NuageDisque) change avec lui.
 *
 * Les mots choisis du thème affiché remplissent la barre, entre le bouton et
 * le champ, comme les tags du Finder (Sarah : « que les mots clés
 * remplissent la barre de recherche et pas une autre barre en dessous du
 * nuage ») ; la croix les retire. Dix au plus par thème.
 *
 * Deux façons de choisir : un clic dans le nuage, ou taper dans le champ, qui
 * ne propose que des mots existants (nuages + mots posés par l'IA) — aucun
 * mot nouveau, donc aucune faute. Un mot tapé va dans son thème (celui de son
 * nuage, ou keywords.theme, classé par Claude), qui s'affiche ; s'il n'est pas
 * encore classé, dans le thème du bouton.
 * Le formulaire envoie chaque mot avec son thème ; la base ignore tout mot
 * inconnu et range le thème (project_keywords.theme_auteur).
 */
export default function MotsClesAuteur({
  initiaux,
  nuages,
  match = null,
  formes,
}: {
  /** Fiction ou documentaire et la technique, en deux crans de plus (voir Formes). */
  formes?: Formes;
  initiaux: MotInitial[];
  nuages: Nuages;
  /** Le match du projet (23/11), s'il existe déjà ; la jauge, elle, suit la saisie. */
  match?: Match | null;
}) {
  // L'anglais de chaque mot connu (nuages, mots déjà choisis, suggestions prises) :
  // le mot reste le français partout en coulisse, l'anglais n'est qu'à l'affichage (08/11).
  const [anglais, setAnglais] = useState<Map<string, string>>(() => {
    const m = new Map<string, string>();
    for (const { cle } of THEMES) for (const [mot, , en] of nuages[cle] ?? []) if (en) m.set(mot, en);
    for (const { mot, motEn } of initiaux) if (motEn) m.set(mot, motEn);
    return m;
  });
  // Où se trouve chaque mot des nuages, pour ranger les mots choisis.
  const ligneDe = useMemo(() => {
    const m = new Map<string, { cle: CleNuage; mot: string }>();
    for (const { cle } of THEMES) for (const [mot] of nuages[cle] ?? []) m.set(cleDe(mot), { cle, mot });
    return m;
  }, [nuages]);

  const [choisis, setChoisis] = useState<Record<CleNuage, string[]>>(() => {
    const depart: Record<CleNuage, string[]> = { styles: [], sujets: [], univers: [] };
    for (const { mot, theme: rangé } of initiaux) {
      // Le nuage d'abord, puis le thème rangé ; un ancien mot sans thème va dans les sujets.
      const trouve = ligneDe.get(cleDe(mot));
      const cle: CleNuage = trouve
        ? trouve.cle
        : THEMES.some((t) => t.cle === rangé)
          ? (rangé as CleNuage)
          : "sujets";
      depart[cle].push(trouve ? trouve.mot : mot);
    }
    return depart;
  });
  // La roulette des thèmes (essai du 01/12/2026) ne tourne que dans un sens : on
  // compte les crans, le thème est le cran modulo trois.
  // Elle s'ouvre sur la première étape pas encore remplie (05/12, Sarah : « oui, ouvre
  // directement ») : Fiction ou documentaire, la technique, puis le premier thème qui
  // n'a pas ses trois mots ; tout est rempli, elle s'ouvre sur le premier thème.
  const [cran, setCran] = useState(() => {
    const seuil = match?.seuil ?? 3;
    const etapes = [
      ...THEMES.map(({ cle }) => choisis[cle].length < seuil),
      ...(formes ? [!formes.posture, formes.techniques.length === 0] : []),
    ];
    const premiere = etapes.indexOf(true);
    return premiere >= 0 ? premiere : 0;
  });
  // Les crans de la roue : les deux formes d'abord quand la page les confie, puis les trois thèmes.
  const avecFormes = !!formes;
  // Les trois thèmes d'abord, Fiction ou documentaire et la technique à la fin (05/12, Sarah :
  // « commencer par ces mots-clés et terminer par Fiction documentaire, car c'est un choix à
  // cliquer et c'est très clair »).
  const CRANS = useMemo(() => (avecFormes ? [...THEMES, ...CRANS_FORMES] : THEMES), [avecFormes]);
  const cleCran: CleCran = CRANS[cran % CRANS.length].cle;
  const estForme = cleCran === "posture" || cleCran === "technique";
  // Sur un cran de forme, pas de nuage : « theme » ne sert alors à rien, on lui garde une valeur valide.
  const theme: CleNuage = estForme ? "styles" : (cleCran as CleNuage);
  const setTheme = (cle: CleCran) =>
    setCran((c) => c + ((CRANS.findIndex((t) => t.cle === cle) - (c % CRANS.length) + CRANS.length) % CRANS.length));
  // Trois mots par thème dévoilent le match (0315) : la roulette passe alors au thème suivant.
  const SEUIL_MATCH = match?.seuil ?? 3;
  const [combien, setCombien] = useState(DEFAUT);
  // Le nuage est fermé au départ (23/11, Sarah : l'auteur ne faisait que piocher
  // dedans, « réducteur ») : on tape d'abord, « Besoin d'idées ? » l'ouvre.
  const [nuageOuvert, setNuageOuvert] = useState(false);
  const [saisie, setSaisie] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  // La recherche a répondu sans aucun mot : on le dit (05/12, Sarah : « comment puis-je le savoir »).
  const [inconnu, setInconnu] = useState(false);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Les mots demandés par l'auteur, que le site ne connaît pas encore (05/12, Sarah : « laisser
  // ce mot affiché, comme demandé par l'auteur. Et c'est moi qui valide en admin ») : ils restent
  // dans la barre, d'une autre couleur, jusqu'à la décision de l'admin (/admin/mots-demandes).
  const [attente, setAttente] = useState<Set<string>>(
    () => new Set(initiaux.filter((m) => m.enAttente).map((m) => cleDe(m.mot))),
  );

  const tous = [...choisis.styles, ...choisis.sujets, ...choisis.univers];
  const dejaChoisi = (mot: string) => tous.some((x) => cleDe(x) === cleDe(mot));

  // Les suggestions pendant la frappe, à partir de deux lettres.
  useEffect(() => {
    if (minuteur.current) clearTimeout(minuteur.current);
    const q = saisie.trim();
    setInconnu(false);
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    let annule = false;
    minuteur.current = setTimeout(async () => {
      const { data } = await createClient().rpc("suggerer_mots_cles", { q, p_limite: 8 });
      if (annule) return;
      setSuggestions((data ?? []) as Suggestion[]);
      setInconnu(!data || data.length === 0);
    }, 200);
    return () => {
      annule = true;
      if (minuteur.current) clearTimeout(minuteur.current);
    };
  }, [saisie]);

  const basculer = (cle: CleNuage, mot: string) =>
    setChoisis((avant) => {
      const liste = avant[cle];
      if (liste.includes(mot)) return { ...avant, [cle]: liste.filter((x) => x !== mot) };
      return { ...avant, [cle]: [...liste, mot] };
    });

  /**
   * Un mot suggéré va dans son thème : celui de son nuage, sinon celui que
   * Claude lui a donné (keywords.theme) ; le bouton passe sur ce thème pour
   * qu'on voie où il est rangé. Un mot pas encore classé va dans le thème du bouton.
   */
  /** Le bouton passe tout seul au thème suivant après un court instant (23/11/2026, Sarah). */
  const avance = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (avance.current && clearTimeout(avance.current)), []);

  // La lumière qui passe d'un ovale à l'autre tant que rien n'est choisi
  // (05/12, Sarah : « le halo rouge qui alterne entre fiction ou documentaire »).
  const [lumiere, setLumiere] = useState(0);
  useEffect(() => {
    if (!estForme) return;
    const t = setInterval(() => setLumiere((n) => n + 1), 1100);
    return () => clearInterval(t);
  }, [estForme]);
  const choisir = (cle: CleNuage, mot: string) => {
    const avant = choisis[cle];
    const apres = avant.includes(mot) ? avant.length : avant.length + 1;
    // Le thème vient d'avoir ses trois mots (23/11, Sarah : faire comprendre
    // qu'il faut passer à 1/3, 2/3 puis 3/3) : on passe au thème suivant qui
    // n'a pas encore les siens.
    const atteint = !avant.includes(mot) && apres === SEUIL_MATCH;
    basculer(cle, mot);
    if (!atteint) return;
    const depart = THEMES.findIndex((t) => t.cle === cle);
    const suivant: CleCran | undefined =
      [1, 2].map((n) => THEMES[(depart + n) % THEMES.length].cle).find((c) => choisis[c].length < SEUIL_MATCH) ??
      (formes && !formes.posture ? "posture" : formes && formes.techniques.length === 0 ? "technique" : undefined);
    if (!suivant) return;
    if (avance.current) clearTimeout(avance.current);
    avance.current = setTimeout(() => setTheme(suivant), 700);
  };

  const prendre = ({ label: suggere, theme: sonTheme, label_en }: Suggestion) => {
    const trouve = ligneDe.get(cleDe(suggere));
    if (label_en) setAnglais((avant) => new Map(avant).set(trouve ? trouve.mot : suggere, label_en));
    const cle: CleNuage = trouve ? trouve.cle : THEMES.some((t) => t.cle === sonTheme) ? (sonTheme as CleNuage) : theme;
    setTheme(cle);
    if (!dejaChoisi(suggere)) choisir(cle, trouve ? trouve.mot : suggere);
    setSaisie("");
    setSuggestions([]);
  };

  /** « Demander ce mot » : le mot tapé entre tout de suite dans le thème affiché, en attente. */
  const demander = () => {
    const mot = saisie.trim().replace(/\s+/g, " ").slice(0, 60);
    if (!mot || dejaChoisi(mot)) return;
    setAttente((avant) => new Set(avant).add(cleDe(mot)));
    choisir(theme, mot);
    setSaisie("");
    setSuggestions([]);
    setInconnu(false);
  };

  const proposees = suggestions.filter((s) => !dejaChoisi(s.label));
  const langue = useLangueDuGlobe();
  const en = langue === "en";
  const sansMouvement = useReducedMotion();
  // À l'arrivée à l'écran, la roulette fait un tour complet, une fois : on voit
  // passer les trois thèmes et on revient à celui du départ.
  const roulette = useRef<HTMLButtonElement>(null);
  const enVue = useInView(roulette, { once: true, amount: 1 });
  useEffect(() => {
    if (!enVue || sansMouvement) return;
    // Un tour complet dure à peu près autant à trois crans qu'à cinq.
    const pas = Math.round(1950 / CRANS.length);
    const tours = CRANS.map((_, i) => setTimeout(() => setCran((c) => c + 1), 500 + pas * i));
    return () => tours.forEach(clearTimeout);
  }, [enVue, sansMouvement, CRANS]);
  const montre = (mot: string) => (en && anglais.get(mot)) || mot;
  const rang = THEMES.findIndex((t) => t.cle === theme) + 1;
  const themeSuivant = () => setCran((c) => c + 1);
  // Ce qu'on attend sur le cran affiché (04/12, Sarah : « comment faire comprendre à l'auteur
  // qu'on attend 3 choix »). Pour un thème : la phrase grise « 3 mots minimum » dans le champ,
  // comme pour le titre du projet, tant que le thème n'a pas ses trois mots (texte de Sarah ;
  // « cette phrase ne s'inscrit pas pour le choix 1 et 2 »). Pour fiction ou documentaire et la
  // technique : un emplacement vide en pointillés tant que rien n'est choisi.
  const manqueTheme = !estForme && choisis[theme].length < SEUIL_MATCH;
  // La barre écrit toute seule tant qu'elle est vide et qu'on n'y est pas (05/12, Sarah, d'après
  // « suggestive search » de 21st.dev : « cela fait comprendre qu'il faut taper quelque chose ») :
  // la phrase du thème, puis trois mots du nuage de ce thème, les plus utilisés.
  const [dansLeChamp, setDansLeChamp] = useState(false);
  // Globe sur EN : la même phrase en anglais (05/12, Sarah : « si la page est en anglais »).
  // Dès le premier mot posé, la phrase compte ce qui manque : « encore 1 mot minimum »
  // (05/12, Sarah : « quand je tape, il remet la même phrase. J'ai déjà mis 2 mots clés »).
  const restants = manqueTheme ? SEUIL_MATCH - choisis[theme].length : 0;
  const phraseDuChamp = manqueTheme
    ? restants < SEUIL_MATCH
      ? en
        ? `${restants} more word${restants > 1 ? "s" : ""} minimum`
        : `encore ${restants} mot${restants > 1 ? "s" : ""} minimum`
      : `${SEUIL_MATCH} ${(en ? MINIMUM_DU_THEME_EN : MINIMUM_DU_THEME)[theme]} minimum`
    : en
      ? "Type a keyword…"
      : "Tape un mot-clé…";
  const exemples = (nuages[theme] ?? []).slice(0, 3).map(([mot, , motEn]) => (en && motEn) || mot);
  const ecrit = !estForme && !saisie && !dansLeChamp && !sansMouvement;
  const faits = cleCran === "posture" ? (formes?.posture ? 1 : 0) : (formes?.techniques.length ?? 0);
  const manquants = estForme && faits === 0 ? 1 : 0;
  // Fiction ou documentaire : un seul choix, puis la roue passe au cran suivant.
  const choisirPosture = (valeur: string) => {
    if (!formes) return;
    formes.surChange(valeur, formes.techniques);
    if (avance.current) clearTimeout(avance.current);
    avance.current = setTimeout(() => setTheme("technique"), 700);
  };
  const basculerTechnique = (valeur: string) => {
    if (!formes) return;
    // La première technique choisie : la roue passe au thème suivant, comme un thème qui
    // vient d'avoir ses trois mots (04/12, Sarah : « c'est resté bloqué »). On y revient
    // d'un clic sur la roue pour en ajouter une autre.
    // Depuis le 05/12 la technique est la dernière étape : on ne repart vers un thème
    // que s'il lui manque encore des mots.
    const themeManquant = THEMES.find(({ cle }) => choisis[cle].length < SEUIL_MATCH)?.cle;
    if (formes.techniques.length === 0 && cleCran === "technique" && themeManquant) {
      if (avance.current) clearTimeout(avance.current);
      avance.current = setTimeout(() => setTheme(themeManquant), 900);
    }
    formes.surChange(
      formes.posture,
      formes.techniques.includes(valeur) ? formes.techniques.filter((t) => t !== valeur) : [...formes.techniques, valeur],
    );
  };

  // Le nuage du thème : les mots les plus utilisés, plus ceux déjà choisis qui seraient plus loin.
  const mots = nuages[theme] ?? [];
  const liste = choisis[theme];
  const motsNuage = useMemo(() => {
    const premiers = mots.slice(0, combien);
    const loin = mots.slice(combien).filter(([m]) => liste.includes(m));
    return [...premiers, ...loin].map(([label, effectif, labelEn]) => ({ label, effectif, labelEn }));
  }, [mots, combien, liste]);

  return (
    <div className={formStyles.field} data-visite="mots-cles">
      <span id="mots-cles-auteur-libelle">
        Optimisez la recherche avec des mots-clés adaptés à votre projet pour booster sa visibilité.
      </span>
      {THEMES.flatMap(({ cle }) =>
        choisis[cle].map((m) => (
          <span key={m} hidden>
            <input type="hidden" name="mots_cles_auteur" value={m} />
            <input type="hidden" name="mots_cles_auteur_theme" value={cle} />
          </span>
        )),
      )}

      {/* Le match du projet (23/11) : au-dessus du nuage, sinon on ne le voit pas (Sarah, 23/11) ; la jauge se remplit pendant la saisie, le match arrive à l'enregistrement. */}
      <CarteMatch
        themes={{ styles: choisis.styles.length, sujets: choisis.sujets.length, univers: choisis.univers.length }}
        seuil={match?.seuil ?? 3}
        match={match}
        nouvelOnglet
      />

      <div className={styles.zoneSaisie}>
        <span className={styles.champModes}>
          {/* La roulette des thèmes (essai du 01/12/2026, Sarah : « sans le côté
              bouton », modèle des liens qui roulent de « Hero section with animated
              navbar ») : les trois titres écrits l'un sous l'autre, celui en cours au
              milieu, les voisins à demi visibles ; un clic fait tourner d'un cran. */}
          <button
            ref={roulette}
            type="button"
            className={`${styles.roulette} notranslate`}
            translate="no"
            onClick={themeSuivant}
            aria-label={`${en ? CRANS[cran % CRANS.length].titreEn : CRANS[cran % CRANS.length].titre}. ${en ? "Click to change" : "Cliquer pour changer"}`}
          >
            {/* Les trois titres, invisibles : ils donnent sa largeur à la roulette. */}
            {CRANS.map(({ cle, titre: fr, titreEn }) => (
              <span key={cle} className={styles.rouletteGabarit} aria-hidden="true">
                {en ? titreEn : fr}
              </span>
            ))}
            {[-2, -1, 0, 1, 2].map((ecart) => {
              const position = cran + ecart;
              const t = CRANS[((position % CRANS.length) + CRANS.length) % CRANS.length];
              return (
                <motion.span
                  key={position}
                  className={styles.rouletteMot}
                  data-theme={t.cle}
                  aria-hidden="true"
                  initial={{ y: `${(ecart + 1) * 100}%`, opacity: 0 }}
                  animate={{ y: `${ecart * 100}%`, opacity: ecart === 0 ? 1 : 0.4, scale: ecart === 0 ? 1 : 0.92 }}
                  transition={{ type: "spring", damping: 17, stiffness: 190 }}
                >
                  {en ? t.titreEn : t.titre}
                </motion.span>
              );
            })}
          </button>
          {/* Les mots choisis des trois thèmes, à la suite (23/11, Sarah) : ceux du thème 1
              restent quand on passe au 2 — sinon on croit qu'ils ne sont pas enregistrés.
              Écrits, sans bulle rouge (réservée à l'intitulé), une couleur par thème. */}
          <AnimatePresence initial={false}>
            {THEMES.flatMap(({ cle }) =>
              choisis[cle].map((m) => (
                <motion.button
                  key={`${cle}-${m}`}
                  type="button"
                  layout
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className={`${styles.tag} ${attente.has(cleDe(m)) ? styles.tagAttente : ""}`}
                  data-theme={cle}
                  onClick={() => basculer(cle, m)}
                  aria-label={`Retirer ${montre(m)}`}
                >
                  {montre(m)}
                  <span className={styles.tagCroix} aria-hidden="true">
                    ×
                  </span>
                </motion.button>
              )),
            )}
          </AnimatePresence>
          {/* Fiction ou documentaire et les techniques choisies, écrits comme des mots. */}
          {formes?.posture && (
            <button type="button" className={styles.tag} data-theme="formes" onClick={() => setTheme("posture")}>
              {POSTURES.find((p) => p.value === formes.posture)?.label ?? formes.posture}
            </button>
          )}
          {formes?.techniques.map((t) => (
            <button
              key={t}
              type="button"
              className={styles.tag}
              data-theme="formes"
              onClick={() => basculerTechnique(t)}
              aria-label={`Retirer ${TECHNIQUES.find((x) => x.value === t)?.label ?? t}`}
            >
              {TECHNIQUES.find((x) => x.value === t)?.label ?? t}
              <span className={styles.tagCroix} aria-hidden="true">
                ×
              </span>
            </button>
          ))}
          {/* L'emplacement encore vide d'un cran de forme. */}
          {Array.from({ length: manquants }, (_, i) => (
            <span key={`vide-${i}`} className={styles.vide} aria-hidden="true">
              +
            </span>
          ))}
          {!estForme && (
            <span className={styles.zoneTape}>
            <input
              type="text"
              className={`${styles.champModesInput} ${manqueTheme ? styles.champRouge : ""}`}
              placeholder={ecrit ? "" : phraseDuChamp}
              maxLength={60}
              aria-labelledby="mots-cles-auteur-libelle"
              autoComplete="off"
              value={saisie}
              onFocus={() => setDansLeChamp(true)}
              onBlur={() => setDansLeChamp(false)}
              onChange={(e) => setSaisie(e.target.value)}
              onKeyDown={(e) => {
                // Entrée prend la première suggestion au lieu d'envoyer le formulaire.
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (proposees[0]) prendre(proposees[0]);
                }
                if (e.key === "Escape") setSuggestions([]);
              }}
            />
            {ecrit && (
              <MachineAEcrire
                key={`${theme}-${en}`}
                // Plus de phrase rouge dans l'animation (05/12, Sarah : « inutile. Directement
                // sur celle en gris ») : seulement les exemples ; elle reste quand on clique dedans.
                phrases={exemples.length ? exemples : [phraseDuChamp]}
                premiereRouge={false}
              />
            )}
            </span>
          )}
          {/* Le dessin du nuage remplace « Besoin d'idées ? » (05/12, Sarah : « ils vont
              tous mettre les mêmes mots », « tu remets le dessin du nuage, ils iront
              cliquer dessus ») : on tape d'abord, le nuage reste une aide. */}
          {!estForme && (
            <button
              type="button"
              className={`${styles.nuageBouton} ${nuageOuvert ? styles.nuageBoutonOuvert : ""} ${
                inconnu && !nuageOuvert && saisie.trim().length >= 2 ? styles.nuageBoutonAllume : ""
              }`}
              aria-expanded={nuageOuvert}
              aria-controls="mots-cles-auteur-nuage"
              aria-label={en ? "Need ideas?" : "Besoin d'idées ?"}
              title={en ? "Need ideas?" : "Besoin d'idées ?"}
              onClick={() => setNuageOuvert((o) => !o)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18z" />
              </svg>
            </button>
          )}
        </span>
        {inconnu && saisie.trim().length >= 2 && (
          <div className={styles.inconnu}>
            <p>
              Ce mot n&apos;existe pas encore sur le site. Essaie un mot proche, ou clique sur le nuage pour trouver des
              idées.
            </p>
            {/* Plus de bouton « Trouver des idées » (05/12, Sarah : « pour éviter que tout le monde
                clique sur le nuage avec peu de choix ») : le dessin du nuage reste au bout de la barre. */}
            {/* Le mot reste dans la barre, d'une autre couleur, jusqu'à la validation de l'admin
                (05/12, Sarah : « ok pour le bouton »). */}
            <BoutonInverse rond onClick={demander}>
              Demander ce mot
            </BoutonInverse>
          </div>
        )}
        {proposees.length > 0 && (
          <ul className={styles.suggestions} role="listbox">
            {proposees.map((s) => (
              <li key={s.label}>
                <button type="button" role="option" aria-selected={false} onClick={() => prendre(s)}>
                  {enSurbrillance((en && s.label_en) || s.label, saisie)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Un cran de forme : ses ovales, à la place du nuage. */}
      {estForme && formes && (
        <div className={styles.formes}>
          {cleCran === "posture"
            ? POSTURES.map((p, i) => (
                <button
                  key={p.value}
                  type="button"
                  className={`${styles.forme} ${!formes.posture && lumiere % POSTURES.length === i ? styles.formeLumiere : ""}`}
                  aria-pressed={formes.posture === p.value}
                  onClick={() => choisirPosture(p.value)}
                >
                  {p.label}
                </button>
              ))
            : TECHNIQUES.map((t, i) => (
                <button
                  key={t.value}
                  type="button"
                  className={`${styles.forme} ${formes.techniques.length === 0 && lumiere % TECHNIQUES.length === i ? styles.formeLumiere : ""}`}
                  aria-pressed={formes.techniques.includes(t.value)}
                  onClick={() => basculerTechnique(t.value)}
                >
                  {t.label}
                </button>
              ))}
          {/* Plus de « Suivant → » ici (05/12, Sarah : « C'est plus rapide de directement
              cliquer sur le bon mot clé ») : le choix fait déjà tourner la roue. */}
        </div>
      )}


      {/* Le nuage du thème choisi, celui du Finder. */}
      {nuageOuvert && !estForme && (
      <div id="mots-cles-auteur-nuage" className={styles.nuage} data-theme={theme}>
        <div className={styles.nuageEntete}>
          {/* « notranslate » : la traduction automatique fige le texte qu'elle a
              traduit, et le compteur restait à 0 en anglais (08/11). */}
          <span className="notranslate" translate="no">
            {liste.length}
            {rang < THEMES.length && (
              <button type="button" className={styles.suivant} onClick={themeSuivant}>
                {en ? "Next" : "Suivant"} →
              </button>
            )}
          </span>
          <div className={styles.reglage}>
            <button
              type="button"
              onClick={() => setCombien((n) => Math.max(MIN, n - PAS))}
              disabled={combien <= MIN}
              aria-label="Afficher moins de mots-clés"
              title="Moins de mots-clés"
            >
              −
            </button>
            <span>{Math.min(combien, mots.length)} mots</span>
            <button
              type="button"
              onClick={() => setCombien((n) => Math.min(MAX, n + PAS))}
              disabled={combien >= MAX || combien >= mots.length}
              aria-label="Afficher plus de mots-clés"
              title="Plus de mots-clés"
            >
              +
            </button>
          </div>
        </div>
        <NuageDisque mots={motsNuage} choisis={liste} enAnglais={en} onChoisir={(mot) => choisir(theme, mot)} />
      </div>
      )}

    </div>
  );
}
