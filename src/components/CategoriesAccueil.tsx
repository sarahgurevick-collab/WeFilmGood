"use client";

import { useEffect, useRef, useState } from "react";
import CaseEmailAvion from "./CaseEmailAvion";
import styles from "./CategoriesAccueil.module.css";

/*
 * Les métiers de l'accueil, reliés dans l'univers (17/12/2026, Sarah :
 * « supprimer la pyramide », « repartir vers l'idée de connexion dans
 * l'univers »). « Auteur » au milieu, en plus grand ; les cinq autres
 * métiers autour, tous reliés à lui et entre eux. Des traits de lumière
 * circulent vite sur les fils, d'après « Pulse Beams » (21st.dev, redessiné
 * ici). Tous les métiers sont noirs au repos et prennent leur couleur à leur
 * tour, « Auteur » compris (rouge). Choisi après essai des éclairs en zigzag :
 * étiquette git accueil-avec-eclairs.
 * Le ciel étoilé est celui de tout
 * l'en-tête (GalaxieAccueil).
 * Avant, la pyramide des mots qui tombent : étiquette git
 * accueil-avant-metiers-relies.
 *
 * Les métiers s'éclairent seuls, à tour de rôle, avec leur phrase dessous ;
 * un clic éclaire un métier et arrête le tour. La place de la phrase est
 * réservée : la page ne saute pas.
 *
 * Visiteur : la case email est sous la phrase ; son bouton-avion n'apparaît
 * qu'une fois l'adresse complète. Le métier cliqué est coché d'avance dans
 * le nouveau profil ; un métier éclairé tout seul ne l'est pas. Toucher la
 * case arrête le tour.
 *
 * Textes de Sarah.
 */

type Metier = {
  id: string;
  nom: string;
  /** Couleur du métier, lisible sur le fond noir. */
  couleur: string;
  /** Couleur du nom quand le métier est éclairé (fond de sa couleur). */
  encre: string;
  /** Sa place dans le ciel (classe CSS). */
  place: string;
  texte: string;
};

// « Auteur » d'abord : c'est le centre. Les autres dans le sens de la montre.
const METIERS: Metier[] = [
  {
    id: "auteur",
    nom: "Auteur",
    couleur: "#ff4d45",
    encre: "#fff",
    place: styles.auteur,
    texte: "Dépose ton projet, participe aux appels à projets de la Maison des Scénaristes…",
  },
  {
    id: "realisateur",
    nom: "Réalisateur",
    couleur: "#f79a52",
    encre: "#2e1300",
    place: styles.realisateur,
    texte: "Trouve un projet à réaliser, compose ton équipe et ton casting…",
  },
  {
    id: "producteur",
    nom: "Producteur",
    couleur: "#4fd07c",
    encre: "#06210f",
    place: styles.producteur,
    texte: "Déniche une pépite, un co-producteur avec qui t’associer…",
  },
  {
    id: "autres",
    nom: "Autres Talents",
    couleur: "#4fd3d1",
    encre: "#04302f",
    place: styles.autres,
    texte: "Propose tes talents et tes compétences, contacte les équipes…",
  },
  {
    id: "compositeur",
    nom: "Compositeur",
    couleur: "#b48cf0",
    encre: "#1c0d33",
    place: styles.compositeur,
    texte: "Découvre les projets, propose tes MusicPitchs, contacte les équipes…",
  },
  {
    id: "comedien",
    nom: "Comédien",
    couleur: "#f2c230",
    encre: "#2b2000",
    place: styles.comedien,
    texte: "Donne vie aux personnages avec ton ComedyPitch, contacte les équipes…",
  },
];
const CADENCE_MS = 4000;

// Les fils : de l'auteur vers chacun, puis le tour entre les autres. Le
// troisième nombre décale les lumières, pour qu'elles ne partent pas ensemble.
const FILS: [number, number, number][] = [
  [0, 1, 0],
  [0, 2, 0.45],
  [0, 3, 0.2],
  [0, 4, 0.7],
  [0, 5, 0.9],
  [1, 2, 0.3],
  [2, 3, 0.6],
  [3, 4, 0.1],
  [4, 5, 0.5],
  [5, 1, 0.8],
];
/** Durée d'un passage de lumière (vitesse « Rapide » choisie par Sarah). */
const PASSAGE_AUTEUR_MS = 1180;
const PASSAGE_TOUR_MS = 1910;
/** Longueur du trait de lumière, en part du fil. */
const TRAIT = 0.42;

type Point = { x: number; y: number };

/** Un trait de lumière violet puis bleu, dont la tête est à `p` du fil. */
function lumiere(c: CanvasRenderingContext2D, a: Point, b: Point, p: number, fort: boolean) {
  const debut = Math.max(0, p - TRAIT);
  const fin = Math.min(1, p);
  if (fin <= debut) return;
  const x = (k: number) => a.x + (b.x - a.x) * k;
  const y = (k: number) => a.y + (b.y - a.y) * k;
  const g = c.createLinearGradient(x(p - TRAIT), y(p - TRAIT), x(p), y(p));
  g.addColorStop(0, "rgba(174, 72, 255, 0)");
  g.addColorStop(0.35, "#6344f5");
  g.addColorStop(0.85, "#18ccfc");
  g.addColorStop(1, "rgba(24, 204, 252, 0)");
  c.strokeStyle = g;
  c.beginPath();
  c.moveTo(x(debut), y(debut));
  c.lineTo(x(fin), y(fin));
  for (const [largeur, opacite] of fort ? [[10, 0.16], [6, 0.25], [3, 1]] : [[6, 0.14], [2.4, 0.9]]) {
    c.lineWidth = largeur;
    c.globalAlpha = opacite;
    c.stroke();
  }
  c.globalAlpha = 1;
}

export default function CategoriesAccueil({
  visiteur = false,
}: {
  /** Sans compte : la case email est sous les métiers. */
  visiteur?: boolean;
}) {
  const ciel = useRef<HTMLDivElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const [eclaire, setEclaire] = useState(0);
  // Le même, lu par le dessin sans le relancer.
  const eclaireDessin = useRef(0);
  // Le tour s'arrête au premier clic du visiteur.
  const [seul, setSeul] = useState(true);
  // Le métier que le visiteur a touché lui-même.
  const [clique, setClique] = useState<string | null>(null);

  useEffect(() => {
    eclaireDessin.current = eclaire;
  }, [eclaire]);

  /* Les fils et les lumières. Le dessin ne tourne que quand il est à l'écran ;
     qui a demandé moins d'animations voit les fils immobiles. */
  useEffect(() => {
    const zone = ciel.current;
    const canvas = toile.current;
    const c = canvas?.getContext("2d");
    if (!zone || !canvas || !c) return;
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let points: Point[] = [];
    let largeur = 0;
    let hauteur = 0;
    let image = 0;

    const dessiner = (t: number) => {
      c.clearRect(0, 0, largeur, hauteur);
      c.lineCap = "round";
      c.strokeStyle = "#39415a";
      c.lineWidth = 1.2;
      for (const [a, b] of FILS) {
        c.beginPath();
        c.moveTo(points[a].x, points[a].y);
        c.lineTo(points[b].x, points[b].y);
        c.stroke();
      }
      const actif = eclaireDessin.current;
      for (const [a, b, decalage] of FILS) {
        const rayon = a === 0;
        const passage = rayon ? PASSAGE_AUTEUR_MS : PASSAGE_TOUR_MS;
        const p = calme ? 0.75 : ((t / passage + decalage) % 1) * (1 + TRAIT);
        lumiere(c, points[a], points[b], p, rayon && (actif === 0 || actif === b));
      }
    };
    const mesurer = () => {
      const densite = Math.min(2, window.devicePixelRatio || 1);
      // La place à l'écran, pas offsetLeft : celui-ci ignore le centrage CSS.
      const cadre = zone.getBoundingClientRect();
      largeur = cadre.width;
      hauteur = cadre.height;
      canvas.width = largeur * densite;
      canvas.height = hauteur * densite;
      c.setTransform(densite, 0, 0, densite, 0, 0);
      points = Array.from(zone.querySelectorAll("button")).map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left - cadre.left + r.width / 2, y: r.top - cadre.top + r.height / 2 };
      });
      dessiner(performance.now());
    };
    const boucle = (t: number) => {
      dessiner(t);
      image = requestAnimationFrame(boucle);
    };

    mesurer();
    const taille = new ResizeObserver(mesurer);
    taille.observe(zone);
    zone.querySelectorAll("button").forEach((el) => taille.observe(el));
    const vue = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(image);
      if (e.isIntersecting && !calme) image = requestAnimationFrame(boucle);
    });
    vue.observe(zone);
    return () => {
      cancelAnimationFrame(image);
      taille.disconnect();
      vue.disconnect();
    };
  }, []);

  /* Le tour : un métier éclairé à la fois, l'un après l'autre. */
  useEffect(() => {
    if (!seul) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tic = window.setInterval(() => {
      if (!document.hidden) setEclaire((i) => (i + 1) % METIERS.length);
    }, CADENCE_MS);
    return () => window.clearInterval(tic);
  }, [seul]);

  const actif = METIERS[eclaire];

  return (
    <div className={styles.bloc}>
      <div ref={ciel} className={styles.ciel}>
        <canvas ref={toile} className={styles.fils} aria-hidden="true" />
        {METIERS.map((m, i) => (
          <div key={m.id} className={`${styles.place} ${m.place}`}>
            <button
              type="button"
              className={`${styles.mot} ${i === 0 ? styles.centre : ""}`}
              style={{ ["--couleur" as string]: m.couleur, ["--encre" as string]: m.encre }}
              aria-pressed={i === eclaire}
              onClick={() => {
                setSeul(false);
                setEclaire(i);
                setClique(m.id);
              }}
            >
              <span>{m.nom}</span>
            </button>
          </div>
        ))}
      </div>
      {/* La phrase du métier éclairé, dans sa couleur (07/12, Sarah). */}
      <p className={styles.ligne} aria-live={seul ? "off" : "polite"}>
        <span key={actif.id} className={styles.ligneTexte} style={{ color: actif.couleur }}>
          {actif.texte}
        </span>
      </p>
      {visiteur && (
        <div className={styles.email} onFocus={() => setSeul(false)}>
          <CaseEmailAvion
            label="Rejoins-nous"
            exemple="rejoinsnous@exemple.com"
            avionAttend
            hauteur={56}
            lettre={0.29}
            fete
            pro
            metier={clique}
          />
        </div>
      )}
    </div>
  );
}
