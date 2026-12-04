"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import styles from "./CouloirAffiches.module.css";

/*
 * Le couloir d'affiches du « Wall of Fame ».
 *
 * Version du 04/12/2026 (Sarah), d'après « Endless » de 21st.dev
 * (@helloweblisy), refait à la main sans GSAP ni Tailwind : deux murs
 * d'affiches, à gauche et à droite, qui viennent du fond vers le visiteur ;
 * le milieu reste libre pour le titre. Sa raison : « je peux mettre le titre
 * au milieu ». Avant (03/12) : deux files qui sortaient en éventail, d'après
 * « Image Stream Hero » (étiquette git accueil-avant-couloir-endless).
 *
 * Un clic sur une affiche ouvre sa fiche (04/12, Sarah) : l'image en grand,
 * le titre, l'auteur et, quand il est rempli, le palmarès. Sous la souris,
 * le couloir s'arrête pour qu'on puisse viser une affiche.
 *
 * La molette n'est pas retenue : elle fait défiler la page. Chaque carte
 * qui repart du fond prend le film suivant : tous les films passent.
 *
 * Toutes les longueurs sont en « cqw » (centièmes de la largeur du cadre) :
 * le couloir garde ses proportions sur tous les écrans.
 */

export type FilmCouloir = {
  src: string;
  titre: string;
  auteur: string | null;
  /** Le texte libre de Sarah : prix, sélections, sortie… */
  palmares: string | null;
};

// Les réglages du modèle, ramenés à un écran de 1440 px de large.
const P = {
  perspective: 76.4,
  largeur: 26,
  hauteur: 34.67,
  // Le modèle met 33 : un peu plus large ici, pour le titre au milieu.
  ecart: 38,
  angle: 24,
  fond: -166.7,
  devant: 54.2,
  // La carte apparaît et s'efface en fondu aux deux bouts du trajet.
  fonduEntree: 6,
  fonduSortie: 96,
};

function trajet(sens: 1 | -1, nom: string) {
  const pas = [0, P.fonduEntree, P.fonduSortie, 100].map((pc) => {
    const z = P.fond + ((P.devant - P.fond) * pc) / 100;
    const opacite = pc === 0 || pc === 100 ? 0 : 1;
    return `${pc}%{opacity:${opacite};transform:translate3d(${sens * P.ecart}cqw,0,${z.toFixed(2)}cqw) rotateY(${-sens * P.angle}deg)}`;
  });
  return `@keyframes ${nom}{${pas.join("")}}`;
}

const CSS_TRAJETS = trajet(1, "couloir-droite") + trajet(-1, "couloir-gauche");

function Carte({
  films,
  depart,
  suivante,
  nom,
  delai,
  duree,
  onOuvrir,
}: {
  films: FilmCouloir[];
  depart: number;
  /** Donne le numéro du prochain film à montrer, tous murs confondus. */
  suivante: () => number;
  nom: string;
  delai: number;
  duree: number;
  onOuvrir: (film: FilmCouloir) => void;
}) {
  const [n, setN] = useState(depart);
  const film = films[n % films.length];
  return (
    <button
      type="button"
      className={styles.carte}
      style={{ animation: `${nom} ${duree}s linear infinite`, animationDelay: `${delai}s` }}
      // La carte repart du fond, invisible : c'est le moment de changer de
      // film sans que cela se voie.
      onAnimationIteration={() => setN(suivante())}
      onClick={() => onOuvrir(film)}
      aria-label={film.titre}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={film.src} alt="" decoding="async" draggable={false} />
    </button>
  );
}

export default function CouloirAffiches({
  films,
  cartes = 6,
  duree = 16,
  children,
}: {
  films: FilmCouloir[];
  /** Cartes sur chaque mur en même temps. */
  cartes?: number;
  /** Secondes pour traverser tout le couloir. */
  duree?: number;
  children?: ReactNode;
}) {
  const compteur = useRef(cartes * 2);
  const suivante = useMemo(() => () => compteur.current++, []);
  const [ouvert, setOuvert] = useState<FilmCouloir | null>(null);
  const fiche = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = fiche.current;
    if (!d) return;
    if (ouvert && !d.open) d.showModal();
    if (!ouvert && d.open) d.close();
  }, [ouvert]);

  if (films.length === 0) return <div className={styles.cadre}>{children}</div>;

  return (
    <div className={`${styles.cadre} ${ouvert ? styles.arrete : ""}`}>
      <style>{CSS_TRAJETS}</style>
      <div className={styles.scene} style={{ perspective: `${P.perspective}cqw` }}>
        <div className={styles.monde}>
          {(["couloir-gauche", "couloir-droite"] as const).map((nom, mur) =>
            Array.from({ length: cartes }, (_, i) => (
              <Carte
                key={`${nom}-${i}`}
                films={films}
                // Les deux murs ne montrent pas les mêmes films.
                depart={mur * cartes + i}
                suivante={suivante}
                nom={nom}
                // Délai négatif : le couloir est déjà plein à la première
                // image. Les deux murs sont décalés d'une demi-carte, comme
                // dans le modèle : une affiche à gauche, puis une à droite.
                delai={-((2 * i + mur) * duree) / (2 * cartes)}
                duree={duree}
                onOuvrir={setOuvert}
              />
            )),
          )}
        </div>
      </div>
      <div className={styles.contenu}>{children}</div>

      <dialog
        ref={fiche}
        className={styles.fiche}
        onClose={() => setOuvert(null)}
        // Un clic à côté de la fiche la referme.
        onClick={(e) => {
          if (e.target === e.currentTarget) setOuvert(null);
        }}
      >
        {ouvert && (
          <div className={styles.ficheCadre}>
            <button
              type="button"
              className={styles.fermer}
              aria-label="Fermer"
              onClick={() => setOuvert(null)}
            >
              ×
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ouvert.src} alt="" className={styles.ficheImage} />
            <div className={styles.ficheTexte}>
              <h3 className={styles.ficheTitre}>{ouvert.titre}</h3>
              {ouvert.auteur && <p className={styles.ficheAuteur}>{ouvert.auteur}</p>}
              {ouvert.palmares && <p className={styles.fichePalmares}>{ouvert.palmares}</p>}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
