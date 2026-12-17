"use client";

import { useEffect, useRef, useState } from "react";
import CaseEmailAvion from "./CaseEmailAvion";
import { Courant, MARGE } from "@/lib/courant";
import styles from "./CategoriesAccueil.module.css";

/*
 * Les métiers de l'accueil, reliés dans l'univers (17/12/2026, Sarah :
 * « supprimer la pyramide », « repartir vers l'idée de connexion dans
 * l'univers »). « Auteur » au milieu, en rouge, comme un soleil ; les cinq
 * autres métiers autour, tous reliés à lui et entre eux. Un courant
 * électrique saute de l'un à l'autre et fait le tour des boutons (Courant,
 * src/lib/courant.ts ; les lumières plus sages d'avant, le même jour :
 * étiquette accueil-avant-boutons-electriques). Le ciel étoilé est celui de tout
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

// Les fils : de l'auteur vers chacun, puis le tour entre les autres.
const FILS: [number, number][] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [0, 4],
  [0, 5],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 1],
];

export default function CategoriesAccueil({
  visiteur = false,
}: {
  /** Sans compte : la case email est sous les métiers. */
  visiteur?: boolean;
}) {
  const ciel = useRef<HTMLDivElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const [eclaire, setEclaire] = useState(0);
  const courant = useRef<Courant | null>(null);
  // Le tour s'arrête au premier clic du visiteur.
  const [seul, setSeul] = useState(true);
  // Le métier que le visiteur a touché lui-même.
  const [clique, setClique] = useState<string | null>(null);

  /* Le dessin ne tourne que quand il est à l'écran ; qui a demandé moins
     d'animations voit les fils et les contours immobiles. */
  useEffect(() => {
    const zone = ciel.current;
    const canvas = toile.current;
    const c = canvas?.getContext("2d");
    if (!zone || !canvas || !c) return;
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dessin = new Courant(c, FILS, calme);
    courant.current = dessin;
    let image = 0;

    const mesurer = () => {
      const densite = Math.min(2, window.devicePixelRatio || 1);
      // La toile déborde des boutons, pour que la lueur ne soit pas coupée.
      const cadre = canvas.getBoundingClientRect();
      canvas.width = cadre.width * densite;
      canvas.height = cadre.height * densite;
      c.setTransform(densite, 0, 0, densite, 0, 0);
      // La place à l'écran, pas offsetLeft : celui-ci ignore le centrage CSS.
      const boutons = Array.from(zone.querySelectorAll("button")).map((el) => {
        const r = el.getBoundingClientRect();
        return {
          x: r.left - cadre.left + r.width / 2,
          y: r.top - cadre.top + r.height / 2,
          w: r.width,
          h: r.height,
        };
      });
      dessin.placer(boutons, cadre.width, cadre.height);
      dessin.dessiner(performance.now());
    };
    const boucle = (t: number) => {
      dessin.dessiner(t);
      image = requestAnimationFrame(boucle);
    };

    const taille = new ResizeObserver(mesurer);
    taille.observe(zone);
    zone.querySelectorAll("button").forEach((el) => taille.observe(el));
    const vue = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(image);
      if (e.isIntersecting && !calme) image = requestAnimationFrame(boucle);
    });
    vue.observe(zone);
    return () => {
      courant.current = null;
      cancelAnimationFrame(image);
      taille.disconnect();
      vue.disconnect();
    };
  }, []);

  // Le métier qui s'éclaire, seul ou au clic, se décharge vers les autres.
  useEffect(() => {
    courant.current?.decharger(eclaire);
  }, [eclaire]);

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
        {METIERS.map((m, i) => (
          <div key={m.id} className={`${styles.place} ${m.place}`}>
            <button
              type="button"
              className={`${styles.mot} ${i === 0 ? styles.centre : ""}`}
              style={{ ["--couleur" as string]: m.couleur, ["--encre" as string]: m.encre }}
              aria-pressed={i === eclaire}
              onClick={() => {
                setSeul(false);
                // Déjà éclairé : rien ne change, on le décharge à la main.
                if (i === eclaire) courant.current?.decharger(i);
                setEclaire(i);
                setClique(m.id);
              }}
            >
              <span>{m.nom}</span>
            </button>
          </div>
        ))}
        {/* Au-dessus des boutons : le courant passe sur leur contour. */}
        <canvas ref={toile} className={styles.fils} style={{ inset: -MARGE }} aria-hidden="true" />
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
