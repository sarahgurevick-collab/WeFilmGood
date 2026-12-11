"use client";

import { useState, type CSSProperties } from "react";
import styles from "./EtoileSpark.module.css";

/**
 * L'étoile des spectateurs : huit rayons, longs et courts en alternance,
 * avec le nombre d'étoiles reçues au centre.
 *
 * Essai demandé par Sarah le 12/11 d'après « Spark Spinner » de Pedro Lunet
 * (21st.dev), lui-même repris du « Spark » de loadsv. Le code d'origine
 * n'est pas accessible ; la forme est refaite ici. À la différence du
 * modèle, l'étoile ne tourne pas en continu (on croirait que la page
 * charge) : elle est immobile au repos, et ses rayons s'étirent en vague
 * quand on donne une étoile. `scintille` la fait vivre doucement, pour
 * signaler au talent des étoiles arrivées depuis sa dernière visite.
 *
 * Rien n'est enregistré : c'est une forme à regarder, pas encore une fonction.
 */
const ETOILE = { rayons: 8, debut: 27, long: 41, court: 34 }; // debut : distance du centre où commence un rayon
/**
 * Le soleil (essai du 13/11, Sarah : « si j'appelle ma monnaie des soleils »),
 * de la même famille que l'étoile sans être pareil : mêmes rayons arrondis,
 * longs et courts, mêmes mouvements ; mais douze rayons plus courts, autour
 * d'un disque plein, en jaune d'or. Le nombre est écrit sur le disque.
 */
const SOLEIL = { rayons: 12, debut: 31, long: 43, court: 38 };
const DISQUE = 25;
/** Du rouge (dehors) au violet (dedans). */
const ARC_EN_CIEL = ["#e8453c", "#f28c28", "#f5d000", "#3fae49", "#2f80ed", "#8e44ad"];

function ecrire(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10000) return `${(Math.floor(n / 100) / 10).toString().replace(".", ",")} k`;
  return `${Math.floor(n / 1000)} k`;
}

export default function EtoileSpark({
  nombre,
  taille = 64,
  cliquable = false,
  scintille = false,
  soleil = false,
  vague = 0,
  vivant = false,
  lent = false,
  brille = false,
  vif = false,
  fort = false,
  arcEnCiel = false,
}: {
  nombre: number;
  taille?: number;
  /** Un clic ajoute une étoile (à l'écran seulement) et lance la vague. */
  cliquable?: boolean;
  scintille?: boolean;
  /** Dessine le soleil (la monnaie) au lieu de l'étoile. */
  soleil?: boolean;
  /**
   * Le mouvement du modèle (11/12, Sarah, page « Mes soleils ») : les rayons s'évasent en vague
   * pendant que la couronne tourne lentement, sans fin. Mêmes temps et mêmes courbes que le
   * « Spark » de Pedro Lunet (loadsv, licence MIT), dont elle a fourni le code ; la rotation est
   * ralentie pour qu'on ne croie pas à un chargement. Le nombre ne tourne pas.
   */
  vivant?: boolean;
  /**
   * Le soleil brille sur place (11/12, Sarah : « faire briller le soleil sans qu'il se déplace »,
   * la rotation faisait « timer » — et sa fille a demandé pourquoi le soleil s'en allait). Rien ne
   * tourne : les rayons respirent, longs et courts à contretemps, et une lueur va et vient.
   * `lent` l'adoucit encore.
   */
  brille?: boolean;
  /**
   * ESSAI du 11/12 (Sarah : « Essaie l'arc-en-ciel par-dessus le soleil. Juste pour voir ») :
   * un arc-en-ciel posé au-dessus du soleil, hors de ses rayons. Pour le retirer : ôter la prop
   * là où elle est passée (page « Mes soleils »).
   */
  arcEnCiel?: boolean;
  /** Avec `brille` : rayons plus amples et lueur plus forte, pour un petit soleil (barre du site, 11/12 : « on ne voit toujours pas bien l'animation »). */
  fort?: boolean;
  /** Avec `brille` : un rythme plus soutenu, pour signaler quelque chose (un avoir qui attend). */
  vif?: boolean;
  /** Avec `vivant` ou `brille` : le même mouvement, bien plus lent (11/12, Sarah, soleil de la barre : « il n'est pas obligé de tourner vite »). */
  lent?: boolean;
  /** Compteur tenu par le parent : chaque fois qu'il augmente, la vague repart (étoile donnée ailleurs que par le clic interne). */
  vague?: number;
}) {
  const [ajoutees, setAjoutees] = useState(0);
  const total = nombre + ajoutees;
  const texte = ecrire(total);
  const corps = texte.length <= 2 ? 22 : texte.length === 3 ? 17 : 13;
  const forme = soleil ? SOLEIL : ETOILE;
  const mot = soleil ? "soleils" : "étoiles";

  const dessin = (
    <svg
      viewBox="-50 -50 100 100"
      width={taille}
      height={taille}
      className={[soleil && styles.soleil, scintille && !vivant && styles.scintille, vivant && styles.vivant, brille && styles.brille, arcEnCiel && styles.avecArc, brille && vif && styles.vif, brille && fort && styles.fort, (vivant || brille) && lent && styles.lent].filter(Boolean).join(" ") || undefined}
      style={vivant ? ({ "--n": forme.rayons } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      {/* La clé change à chaque étoile donnée : la vague repart de zéro. */}
      <g key={ajoutees + vague} className={ajoutees + vague > 0 ? styles.vague : undefined}>
        <g className={styles.tour}>
          {Array.from({ length: forme.rayons }, (_, i) => (
            <g key={i} transform={`rotate(${i * (360 / forme.rayons)})`}>
              <line
                className={styles.rayon}
                style={{ "--i": i } as CSSProperties}
                x1={0}
                y1={-forme.debut}
                x2={0}
                y2={-(i % 2 === 0 ? forme.long : forme.court)}
              />
            </g>
          ))}
        </g>
        {arcEnCiel &&
          ARC_EN_CIEL.map((couleur, i) => {
            const r = 63 - i * 2.6;
            return (
              <path
                key={couleur}
                className={styles.arc}
                style={{ "--i": i } as CSSProperties}
                d={`M ${-r} 0 A ${r} ${r} 0 0 1 ${r} 0`}
                stroke={couleur}
              />
            );
          })}
        {soleil && <circle className={styles.disque} cx={0} cy={0} r={DISQUE} />}
        <text className={styles.nombre} fontSize={corps} x={0} y={0} textAnchor="middle" dominantBaseline="central">
          {texte}
        </text>
      </g>
    </svg>
  );

  if (!cliquable) {
    return (
      <span className={styles.etoile} role="img" aria-label={`${total} ${mot}`}>
        {dessin}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={`${styles.etoile} ${styles.bouton}`}
      onClick={() => setAjoutees((a) => a + 1)}
      aria-label={`${total} ${mot}`}
    >
      {dessin}
    </button>
  );
}
