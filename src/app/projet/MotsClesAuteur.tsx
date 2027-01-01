"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import BoutonInverse from "@/components/BoutonInverse";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
  // « Univers » tout court depuis le 01/01/2027 : les lieux ont leur rubrique, « Décors & lieux ».
  { cle: "univers", titre: "Univers", titreEn: "Worlds" },
];

/**
 * Fiction ou documentaire (un seul choix) et la technique (au moins une), deux
 * lignes de plus sous les trois thèmes (04/12/2026, Sarah : « y inclure
 * documentaire / fiction et technique »). Ce ne sont pas des mots-clés : ils
 * restent rangés dans leurs cases de la fiche, la page qui affiche l'outil les
 * enregistre (surChange). Sans cette propriété, l'outil n'a que ses trois thèmes.
 */
export type Formes = {
  posture: string;
  techniques: string[];
  surChange: (posture: string, techniques: string[]) => void;
};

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
 * Les mots-clés choisis par l'auteur (07/11/2026, Sarah). Chaque mot appartient
 * à un des trois thèmes (Sarah : « j'ai besoin d'avoir des mots clés dans ces
 * 3 catégories »).
 *
 * Depuis le 12/12/2026 (Sarah : « Personne ne comprend ce qu'il faut faire ni
 * comment », après le bouton 1/3, les trois gélules et la roue) : une seule
 * barre où taper, et sous elle une ligne par thème. Le site range chaque mot
 * dans sa ligne (le thème de son nuage, ou keywords.theme) ; trois ronds par
 * ligne montrent ce qui manque ; un clic sur une ligne ouvre le nuage du
 * Finder (NuageDisque) de ce thème. Retour à la roue : étiquette git
 * mots-cles-avant-lignes.
 *
 * Le champ ne propose que des mots existants (nuages + mots posés par l'IA) —
 * aucun mot nouveau, donc aucune faute ; « Demander ce mot » garde un mot
 * inconnu dans la barre, en gris, jusqu'à la décision de l'admin.
 * Le formulaire envoie chaque mot avec son thème ; la base ignore tout mot
 * inconnu et range le thème (project_keywords.theme_auteur).
 */
export default function MotsClesAuteur({
  initiaux,
  nuages,
  match = null,
  formes,
}: {
  /** Fiction ou documentaire et la technique, en deux lignes de plus (voir Formes). */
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
  // Les mots demandés par l'auteur, que le site ne connaît pas encore (05/12, Sarah : « laisser
  // ce mot affiché, comme demandé par l'auteur. Et c'est moi qui valide en admin ») : ils restent
  // dans la barre, d'une autre couleur, jusqu'à la décision de l'admin (/admin/mots-demandes).
  const [attente, setAttente] = useState<Set<string>>(
    () => new Set(initiaux.filter((m) => m.enAttente).map((m) => cleDe(m.mot))),
  );
  // Plus de roue (12/12/2026, Sarah : « Personne ne comprend ce qu'il faut faire ni comment ») :
  // on ne choisit plus un thème avant de taper. Une seule barre ; chaque mot va tout seul dans
  // la ligne de son thème, sous la barre, et trois ronds par ligne montrent ce qui manque.
  // Un clic sur une ligne ouvre le nuage de ce thème (fermé au départ, 23/11).
  const SEUIL_MATCH = match?.seuil ?? 3;
  const [ouvert, setOuvert] = useState<CleNuage | null>(null);
  const [combien, setCombien] = useState(DEFAUT);
  const [saisie, setSaisie] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  // La recherche a répondu sans aucun mot : on le dit (05/12, Sarah : « comment puis-je le savoir »).
  const [inconnu, setInconnu] = useState(false);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tous = [...choisis.styles, ...choisis.sujets, ...choisis.univers];
  const dejaChoisi = (mot: string) => tous.some((x) => cleDe(x) === cleDe(mot));
  // Les mots d'une ligne : ceux que le site connaît. Un mot demandé reste dans la barre, en
  // gris, et ne remplit aucun rond (il ne compte pas non plus pour le match côté serveur).
  const poses = (cle: CleNuage) => choisis[cle].filter((m) => !attente.has(cleDe(m)));
  const demandes = THEMES.flatMap(({ cle }) =>
    choisis[cle].filter((m) => attente.has(cleDe(m))).map((mot) => ({ cle, mot })),
  );
  const premierManquant: CleNuage = THEMES.find(({ cle }) => poses(cle).length < SEUIL_MATCH)?.cle ?? "styles";
  // La ligne à remplir monte juste sous la barre où l'on tape (29/12/2026, Sarah : « On ne
  // comprend pas que le champ pour remplir concerne la ligne 2… l'ordre devrait changer pour
  // remplir le mot-clé juste au-dessus, sinon la ligne intermédiaire gêne ») : le thème dont
  // le nuage est ouvert, sinon le premier thème qui n'a pas ses trois mots ; elle est cerclée
  // de noir. Les trois thèmes complets, l'ordre d'origine revient.
  const aRemplir: CleNuage | null =
    ouvert ?? THEMES.find(({ cle }) => poses(cle).length < SEUIL_MATCH)?.cle ?? null;
  const themesDansLOrdre = aRemplir
    ? [...THEMES.filter((t) => t.cle === aRemplir), ...THEMES.filter((t) => t.cle !== aRemplir)]
    : THEMES;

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

  // Pas de fond rouge sur le dernier mot posé (12/12, Sarah : « tu peux laisser tomber le bouton
  // rouge » — l'autre mot semblait avoir perdu le sien).
  const choisir = basculer;

  // La lumière qui passe d'un ovale à l'autre tant que rien n'est choisi
  // (05/12, Sarah : « le halo rouge qui alterne entre fiction ou documentaire »).
  const formeVide = !!formes && (!formes.posture || formes.techniques.length === 0);
  const [lumiere, setLumiere] = useState(0);
  useEffect(() => {
    if (!formeVide) return;
    const t = setInterval(() => setLumiere((n) => n + 1), 1100);
    return () => clearInterval(t);
  }, [formeVide]);

  /**
   * Un mot suggéré va dans son thème : celui de son nuage, sinon celui que
   * Claude lui a donné (keywords.theme). Un mot pas encore classé va dans le
   * thème du nuage ouvert, sinon dans les sujets, comme les anciens mots sans thème.
   */
  const prendre = ({ label: suggere, theme: sonTheme, label_en }: Suggestion) => {
    const trouve = ligneDe.get(cleDe(suggere));
    if (label_en) setAnglais((avant) => new Map(avant).set(trouve ? trouve.mot : suggere, label_en));
    const cle: CleNuage = trouve
      ? trouve.cle
      : THEMES.some((t) => t.cle === sonTheme)
        ? (sonTheme as CleNuage)
        : (ouvert ?? "sujets");
    if (!dejaChoisi(suggere)) choisir(cle, trouve ? trouve.mot : suggere);
    setSaisie("");
    setSuggestions([]);
  };

  /** « Demander ce mot » : le mot tapé reste dans la barre, en attente ; l'admin le range en l'acceptant. */
  const demander = () => {
    const mot = saisie.trim().replace(/\s+/g, " ").slice(0, 60);
    if (!mot || dejaChoisi(mot)) return;
    setAttente((avant) => new Set(avant).add(cleDe(mot)));
    basculer(ouvert ?? "sujets", mot);
    setSaisie("");
    setSuggestions([]);
    setInconnu(false);
  };

  const proposees = suggestions.filter((s) => !dejaChoisi(s.label));
  const langue = useLangueDuGlobe();
  const en = langue === "en";
  const sansMouvement = useReducedMotion();
  const montre = (mot: string) => (en && anglais.get(mot)) || mot;
  // La barre écrit toute seule tant qu'elle est vide et qu'on n'y est pas (05/12, Sarah, d'après
  // « suggestive search » de 21st.dev : « cela fait comprendre qu'il faut taper quelque chose ») :
  // trois mots du nuage du premier thème encore incomplet, les plus utilisés.
  const [dansLeChamp, setDansLeChamp] = useState(false);
  const phraseDuChamp = en ? "Type a keyword…" : "Tape un mot-clé…";
  const themeExemples = ouvert ?? premierManquant;
  const exemples = (nuages[themeExemples] ?? []).slice(0, 3).map(([mot, , motEn]) => (en && motEn) || mot);
  const ecrit = !saisie && !dansLeChamp && !sansMouvement;
  // Fiction ou documentaire : un seul choix.
  const choisirPosture = (valeur: string) => formes?.surChange(valeur, formes.techniques);
  const basculerTechnique = (valeur: string) =>
    formes?.surChange(
      formes.posture,
      formes.techniques.includes(valeur) ? formes.techniques.filter((t) => t !== valeur) : [...formes.techniques, valeur],
    );

  // Le nuage du thème ouvert : les mots les plus utilisés, plus ceux déjà choisis qui seraient plus loin.
  const mots = nuages[ouvert ?? "styles"] ?? [];
  const liste = choisis[ouvert ?? "styles"];
  const motsNuage = useMemo(() => {
    const premiers = mots.slice(0, combien);
    const loin = mots.slice(combien).filter(([m]) => liste.includes(m));
    return [...premiers, ...loin].map(([label, effectif, labelEn]) => ({ label, effectif, labelEn }));
  }, [mots, combien, liste]);

  const ronds = (faits: number, total: number) => (
    <span className={styles.ronds} aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`${styles.rond} ${i < faits ? styles.rondPlein : ""}`} />
      ))}
    </span>
  );

  return (
    <div className={formStyles.field} data-visite="mots-cles">
      <span id="mots-cles-auteur-libelle">
        Optimise la recherche avec des mots-clés adaptés à ton projet pour booster sa visibilité.
      </span>
      {THEMES.flatMap(({ cle }) =>
        choisis[cle].map((m) => (
          <span key={m} hidden>
            <input type="hidden" name="mots_cles_auteur" value={m} />
            <input type="hidden" name="mots_cles_auteur_theme" value={cle} />
          </span>
        )),
      )}

      {/* Le match du projet (23/11) : au-dessus du nuage, sinon on ne le voit pas (Sarah, 23/11) ; le match arrive à l'enregistrement. */}
      <CarteMatch
        themes={{ styles: poses("styles").length, sujets: poses("sujets").length, univers: poses("univers").length }}
        seuil={SEUIL_MATCH}
        match={match}
        nouvelOnglet
      />

      <div className={styles.zoneSaisie}>
        <span className={styles.champModes}>
          {/* Les mots demandés, en attente de l'admin : gris soulignés de pointillés, dans la barre. */}
          {demandes.map(({ cle, mot }) => (
            <button
              key={`attente-${mot}`}
              type="button"
              className={`${styles.tag} ${styles.tagAttente}`}
              onClick={() => basculer(cle, mot)}
              aria-label={`Retirer ${mot}`}
            >
              {mot}
              <span className={styles.tagCroix} aria-hidden="true">
                ×
              </span>
            </button>
          ))}
          <span className={styles.zoneTape}>
            <input
              type="text"
              className={styles.champModesInput}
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
                key={`${themeExemples}-${en}`}
                // Plus de phrase rouge dans l'animation (05/12, Sarah : « inutile. Directement
                // sur celle en gris ») : seulement les exemples ; elle reste quand on clique dedans.
                phrases={exemples.length ? exemples : [phraseDuChamp]}
                premiereRouge={false}
              />
            )}
          </span>
        </span>
        {inconnu && saisie.trim().length >= 2 && (
          <div className={styles.inconnu}>
            <p>
              Ce mot n&apos;existe pas encore sur le site. Essaie un mot proche, ou clique sur le nuage pour trouver des
              idées.
            </p>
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

      {/* Les lignes des thèmes : le titre, les ronds à remplir (trois mots par thème dévoilent
          le match), puis les mots rangés là par le site. Un clic sur la ligne ouvre son nuage. */}
      <div className={styles.lignes}>
        {themesDansLOrdre.map(({ cle, titre, titreEn }) => {
          const rangés = poses(cle);
          return (
            <Fragment key={cle}>
              <motion.div
                layout={sansMouvement ? false : "position"}
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
                className={`${styles.ligne} ${ouvert === cle || aRemplir === cle ? styles.ligneOuverte : ""}`}
                data-theme={cle}
                onClick={() => setOuvert((o) => (o === cle ? null : cle))}
              >
                <button
                  type="button"
                  className={`${styles.ligneTete} notranslate`}
                  translate="no"
                  aria-expanded={ouvert === cle}
                  aria-label={`${en ? titreEn : titre}, ${rangés.length}`}
                >
                  <span>{en ? titreEn : titre}</span>
                  {ronds(rangés.length, SEUIL_MATCH)}
                </button>
                <AnimatePresence initial={false}>
                  {rangés.map((m) => (
                    <motion.button
                      key={m}
                      type="button"
                      layout
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className={styles.tag}
                      data-theme={cle}
                      onClick={(e) => {
                        e.stopPropagation();
                        basculer(cle, m);
                      }}
                      aria-label={`Retirer ${montre(m)}`}
                    >
                      {montre(m)}
                      <span className={styles.tagCroix} aria-hidden="true">
                        ×
                      </span>
                    </motion.button>
                  ))}
                </AnimatePresence>
                {/* Le dessin du nuage, au bout de la ligne de son thème (12/12, Sarah : « plus logique
                    de mettre le nuage sur sa ligne. Et pas sur celle où l'on écrit ») ; il s'allume
                    quand le mot tapé n'existe pas (05/12). Le clic est celui de la ligne. */}
                <button
                  type="button"
                  className={`${styles.nuageBouton} ${ouvert === cle ? styles.nuageBoutonOuvert : ""} ${
                    inconnu && !ouvert && saisie.trim().length >= 2 ? styles.nuageBoutonAllume : ""
                  }`}
                  aria-expanded={ouvert === cle}
                  aria-label={en ? "Need ideas?" : "Besoin d'idées ?"}
                  title={en ? "Need ideas?" : "Besoin d'idées ?"}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18z" />
                  </svg>
                </button>
              </motion.div>
              {/* Le nuage du thème, celui du Finder, juste sous sa ligne. */}
              {ouvert === cle && (
                <div id="mots-cles-auteur-nuage" className={styles.nuage} data-theme={cle}>
                  <div className={styles.nuageEntete}>
                    <span />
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
                  <NuageDisque mots={motsNuage} choisis={liste} enAnglais={en} onChoisir={(mot) => choisir(cle, mot)} />
                </div>
              )}
            </Fragment>
          );
        })}
        {/* Fiction ou documentaire et la technique : leurs ovales sont dans la ligne, un clic choisit. 
            Pas de rond ici (12/12, Sarah : « les points ne semblent pas utiles ») : l'ovale rouge dit déjà le choix. */}
        {formes && (
          <>
            <div className={`${styles.ligne} ${styles.ligneFixe}`} data-theme="formes">
              <span className={`${styles.ligneTete} notranslate`} translate="no">
                <span>{en ? "Fiction or documentary" : "Fiction ou documentaire"}</span>
              </span>
              {POSTURES.map((p, i) => (
                <button
                  key={p.value}
                  type="button"
                  className={`${styles.forme} ${!formes.posture && lumiere % POSTURES.length === i ? styles.formeLumiere : ""}`}
                  aria-pressed={formes.posture === p.value}
                  onClick={() => choisirPosture(p.value)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className={`${styles.ligne} ${styles.ligneFixe}`} data-theme="formes">
              <span className={`${styles.ligneTete} notranslate`} translate="no">
                <span>Technique</span>
              </span>
              {TECHNIQUES.map((t, i) => (
                <button
                  key={t.value}
                  type="button"
                  className={`${styles.forme} ${
                    !!formes.posture && formes.techniques.length === 0 && lumiere % TECHNIQUES.length === i
                      ? styles.formeLumiere
                      : ""
                  }`}
                  aria-pressed={formes.techniques.includes(t.value)}
                  onClick={() => basculerTechnique(t.value)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
