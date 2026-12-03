"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import styles from "./CouloirAffiches.module.css";

/*
 * Le couloir d'affiches du « Wall of Fame » (essai du 03/12/2026, Sarah,
 * d'après « Image Stream Hero » de 21st.dev, @ruixen.ui, refait à la main :
 * le site n'a pas Tailwind). Deux files d'affiches viennent du fond de
 * l'écran vers le visiteur et sortent par les côtés.
 *
 * Pourquoi : la galerie d'avant (GalerieSucces) retenait la molette de la
 * souris, et on ne voyait pas qu'il y a beaucoup de films. Ici rien ne
 * retient la souris (le couloir ne reçoit aucun clic), et les deux files
 * montrent des films différents ; chaque carte qui repart du fond prend le
 * film suivant de la liste : tous les films passent, sans fin.
 *
 * Toutes les longueurs sont en « cqw » (centièmes de la largeur du cadre) :
 * le couloir garde ses proportions sur tous les écrans.
 * Retour : étiquette git accueil-avant-couloir-affiches.
 */

// La forme du couloir : les réglages par défaut du modèle.
const P = {
  perspective: 30,
  largeur: 18,
  hauteur: 25,
  rayon: 0.4,
  hauteurNaissance: 2.6,
  hauteurSortie: 46,
  railNaissance: -11,
  railSortie: 44,
  eventail: 3.3,
  angleNaissance: 6,
  angleSortie: 28,
  etapes: 24,
};

function trajet(sens: 1 | -1, nom: string) {
  const pas: string[] = [];
  for (let s = 0; s <= P.etapes; s++) {
    const u = s / P.etapes;
    const echelle = (P.hauteurNaissance / P.hauteur) * Math.pow(P.hauteurSortie / P.hauteurNaissance, u);
    const z = P.perspective * (1 - 1 / echelle);
    const rail = P.railSortie - (P.railSortie - P.railNaissance) * Math.pow(1 - u, P.eventail);
    const angle = P.angleNaissance + (P.angleSortie - P.angleNaissance) * u;
    pas.push(
      `${(u * 100).toFixed(2)}%{transform:translate3d(${(sens * rail).toFixed(2)}cqw,0,${z.toFixed(2)}cqw) rotateY(${(-sens * angle).toFixed(2)}deg)}`,
    );
  }
  return `@keyframes ${nom}{${pas.join("")}}`;
}

const CSS_TRAJETS = trajet(1, "couloir-droite") + trajet(-1, "couloir-gauche");

function Carte({
  images,
  depart,
  suivante,
  nom,
  delai,
  duree,
}: {
  images: string[];
  depart: number;
  /** Donne le numéro du prochain film à montrer, tous rails confondus. */
  suivante: () => number;
  nom: string;
  delai: number;
  duree: number;
}) {
  const [n, setN] = useState(depart);
  const src = images[n % images.length];
  return (
    <div
      className={styles.carte}
      style={{ animation: `${nom} ${duree}s linear infinite`, animationDelay: `${delai}s` }}
      // La carte repart du fond, minuscule et cachée derrière les autres :
      // c'est le moment de changer de film sans que cela se voie.
      onAnimationIteration={() => setN(suivante())}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" decoding="async" draggable={false} />
    </div>
  );
}

export default function CouloirAffiches({
  images,
  cartes = 9,
  duree = 18,
  axe = 55,
  children,
}: {
  images: string[];
  /** Cartes sur chaque file en même temps. */
  cartes?: number;
  /** Secondes pour traverser tout le couloir. */
  duree?: number;
  /** Hauteur de l'axe du couloir, en pourcentage. */
  axe?: number;
  children?: ReactNode;
}) {
  const compteur = useRef(cartes * 2);
  const suivante = useMemo(() => () => compteur.current++, []);
  if (images.length === 0) return <div className={styles.cadre}>{children}</div>;

  return (
    <div className={styles.cadre}>
      <style>{CSS_TRAJETS}</style>
      <div
        className={styles.scene}
        aria-hidden="true"
        style={{ perspective: `${P.perspective}cqw`, perspectiveOrigin: `50% ${axe}%` }}
      >
        <div className={styles.monde} style={{ ["--axe" as string]: `${axe}%` }}>
          {(["couloir-droite", "couloir-gauche"] as const).map((nom, rail) =>
            Array.from({ length: cartes }, (_, i) => (
              <Carte
                key={`${nom}-${i}`}
                images={images}
                // Les deux files ne montrent pas les mêmes films.
                depart={rail * cartes + i}
                suivante={suivante}
                nom={nom}
                // Délai négatif : le couloir est déjà plein à la première image.
                delai={-(i * duree) / cartes}
                duree={duree}
              />
            )),
          )}
        </div>
      </div>
      <div className={styles.contenu}>{children}</div>
    </div>
  );
}
