"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./CategoriesAccueil.module.css";

/*
 * Le texte sous le titre de l'accueil (04/12/2026, Sarah), à la place du
 * sous-titre « La plateforme de rencontres… », du bouton « Dépose ton
 * projet » et de la seconde ligne du titre.
 *
 * Dernière version du 04/12 (« le Drop remplace les bandes de couleur ») :
 * les deux phrases d'abord, puis deux rangées de trois métiers qui tombent
 * et se rangent comme les noms des producteurs du bas de page
 * (PluieProducteurs). Les métiers s'éclairent ensuite seuls, à tour de rôle
 * (« il faut éclairer en automatique ») ; sous la rangée du métier éclairé,
 * la ligne qui le concerne. Un clic éclaire un métier et arrête le tour.
 * La place des lignes est réservée : la page ne saute pas.
 *
 * Avant, le même jour : une ligne par métier toujours affichée, et des
 * bandes de couleur vides au clic (étiquette git
 * accueil-avant-mots-qui-tombent).
 *
 * Textes de Sarah. « Auteur » et « Compositeur » sont ceux de sa dernière
 * proposition ; les quatre autres sont ses lignes d'avant, en attendant
 * les nouvelles (montré dans l'aperçu). Les nombres suivent la base.
 */

type Metier = {
  id: string;
  nom: string;
  /** Couleur du métier, lisible sur le fond noir. */
  couleur: string;
  /** Couleur du nom quand le métier est éclairé (fond de sa couleur). */
  encre: string;
  texte: string;
};

// Les couleurs sont celles de l'anneau des chiffres de l'accueil.
const RANGEES: Metier[][] = [
  [
    {
      id: "auteur",
      nom: "Auteur",
      couleur: "#ff6b63",
      encre: "#2b0806",
      texte:
        "Dépose ton projet, crée ton StoryPitch et participe aux appels à projets de la Maison des Scénaristes",
    },
    {
      id: "compositeur",
      nom: "Compositeur",
      couleur: "#b48cf0",
      encre: "#1c0d33",
      texte:
        "Crée ton Profil, choisis tes mots-clés, rencontre d’autres talents\nTes musiques matchent avec un projet ? Contacte l’auteur.",
    },
    {
      id: "comedien",
      nom: "Comédien",
      couleur: "#f2c230",
      encre: "#2b2000",
      texte: "Donne vie aux personnages avec un ComedyPitch",
    },
  ],
  [
    {
      id: "producteur",
      nom: "Producteur",
      couleur: "#4fd07c",
      encre: "#06210f",
      texte: "Une pépite à dénicher ou un co-producteur avec qui s’associer.",
    },
    {
      id: "autres",
      nom: "Autres Talents",
      couleur: "#f79a52",
      encre: "#2e1300",
      texte: "On a tous besoin de vous !",
    },
    {
      id: "cinefan",
      nom: "CinéFan",
      couleur: "#7ab4ff",
      encre: "#04203f",
      texte: "On a tous besoin de vous !",
    },
  ],
];
const TOUR = RANGEES.flat();
const CADENCE_MS = 4000;
const alea = (a: number, b: number) => a + Math.random() * (b - a);

export default function CategoriesAccueil({
  motsCles,
  themes,
}: {
  /** Mots-clés différents en base ; nul si le compte n'a pas répondu. */
  motsCles: number | null;
  /** Mots différents posés sur les projets : les « thèmes » de l'adhésion. */
  themes: number | null;
}) {
  // Les deux nombres suivent la base (04/12, Sarah), arrondis au millier
  // le plus proche : les thèmes sont ceux de la page de l'adhésion, les
  // mots-clés sont « les mots différents ».
  const milliers = (n: number | null, defaut: number) => Math.round((n ?? defaut) / 1000);

  const zone = useRef<HTMLDivElement>(null);
  // Vrai une fois les mots posés : les lignes apparaissent, le tour commence.
  const [poses, setPoses] = useState(false);
  const [eclaire, setEclaire] = useState(TOUR[0].id);
  // Le tour s'arrête au premier clic du visiteur.
  const [seul, setSeul] = useState(true);

  /* La chute, à l'arrivée sur la page : la rangée du bas d'abord, chaque
     mot de travers, puis il se pose et se redresse. */
  useEffect(() => {
    const el = zone.current;
    if (!el) return;
    // Qui a demandé moins d'animations voit les mots déjà posés, sans tour.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.remove(styles.attente);
      const t0 = window.setTimeout(() => setPoses(true), 0);
      return () => window.clearTimeout(t0);
    }
    const mots = Array.from(el.querySelectorAll<HTMLElement>("button")).reverse();
    const haut = el.getBoundingClientRect().top;
    let fin = 0;
    mots.forEach((mot, i) => {
      const chute = mot.getBoundingClientRect().top - haut + 220 + alea(0, 80);
      const dx = alea(-140, 140);
      const angle = alea(-40, 40);
      const duree = 620 + Math.sqrt(chute) * 18;
      const delai = 500 + i * 140;
      fin = Math.max(fin, duree + delai);
      mot.animate(
        [
          {
            opacity: 0,
            transform: `translate(${dx.toFixed(0)}px, ${(-chute).toFixed(0)}px) rotate(${angle.toFixed(1)}deg)`,
            easing: "cubic-bezier(0.45, 0, 0.9, 0.55)",
          },
          { opacity: 1, offset: 0.2 },
          {
            transform: `translate(0, 0) rotate(${(angle * 0.12).toFixed(1)}deg)`,
            offset: 0.78,
            easing: "ease-out",
          },
          {
            transform: `translate(0, -6px) rotate(${(-angle * 0.05).toFixed(1)}deg)`,
            offset: 0.89,
            easing: "ease-in",
          },
          { transform: "none" },
        ],
        { duration: duree, delay: delai, fill: "backwards" },
      );
    });
    el.classList.remove(styles.attente);
    // Les lignes n'apparaissent qu'une fois les mots posés.
    const t = window.setTimeout(() => setPoses(true), fin);
    return () => window.clearTimeout(t);
  }, []);

  const lignesVisibles = poses || !seul;

  /* Le tour : un métier éclairé à la fois, les six l'un après l'autre. */
  useEffect(() => {
    if (!seul || !poses) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tic = window.setInterval(() => {
      if (document.hidden) return;
      setEclaire((id) => TOUR[(TOUR.findIndex((m) => m.id === id) + 1) % TOUR.length].id);
    }, CADENCE_MS);
    return () => window.clearInterval(tic);
  }, [seul, poses]);

  return (
    <div className={styles.bloc}>
      <p className={styles.texte}>
        {milliers(themes, 16000)}&nbsp;000 thèmes &amp; {milliers(motsCles, 28000)}&nbsp;000 mots-clés
        font matcher les Projets entre eux et les Talents aux Projets.
      </p>
      <p className={styles.texte}>
        Plus de 50 scénaristes Pro mettent leurs neurones en ébullition pour t’aider à améliorer
        tes scripts&nbsp;!
      </p>

      {/* La classe d'attente (mots cachés) est retirée à la main quand la
          chute part : elle n'est jamais remise par un nouveau rendu. */}
      <div ref={zone} className={`${styles.zone} ${styles.attente}`}>
        {RANGEES.map((rangee, r) => {
          const actif = rangee.find((m) => m.id === eclaire);
          return (
            <div key={r} className={styles.groupe}>
              <div className={styles.rangee}>
                {rangee.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={styles.mot}
                    style={{ ["--couleur" as string]: m.couleur, ["--encre" as string]: m.encre }}
                    aria-pressed={m.id === eclaire}
                    onClick={() => {
                      setSeul(false);
                      setEclaire(m.id);
                    }}
                  >
                    {m.nom}
                  </button>
                ))}
              </div>
              <p className={styles.ligne} aria-live="polite">
                {lignesVisibles && actif && (
                  <span key={actif.id} className={styles.ligneTexte}>
                    {actif.texte}
                  </span>
                )}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
