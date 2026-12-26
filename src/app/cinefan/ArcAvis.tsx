"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import styles from "./cinefan.module.css";

export type AvisArc = {
  id: string;
  nom: string;
  photo: string | null;
  texte: string;
  quand: string;
};

/**
 * Les places sur les deux arcs, en degrés (180 = à gauche, 90 = en haut,
 * 0 = à droite). Le haut de l'arc extérieur est gardé pour la pastille du
 * nombre d'avis. L'ordre fait alterner les côtés et les deux arcs, pour
 * que trois ou quatre avis ne se tassent pas d'un seul côté.
 */
const R_EXT = 47;
const R_INT = 32;
const PLACES: { r: number; angle: number }[] = [
  { r: R_INT, angle: 90 },
  { r: R_EXT, angle: 132 },
  { r: R_EXT, angle: 48 },
  { r: R_INT, angle: 152 },
  { r: R_INT, angle: 28 },
  { r: R_EXT, angle: 162 },
  { r: R_EXT, angle: 18 },
  { r: R_EXT, angle: 110 },
  { r: R_EXT, angle: 70 },
];

/** Le cadre fait deux de large pour un de haut : centre en bas, au milieu. */
const position = (r: number, angle: number): CSSProperties => {
  const a = (angle * Math.PI) / 180;
  return { left: `${50 + r * Math.cos(a)}%`, bottom: `${2 * r * Math.sin(a)}%` };
};

export default function ArcAvis({
  avis,
  total,
  chiffres,
  autresChiffres = [],
  children,
}: {
  /** Les avis les plus appréciés, trois ou quatre : un portrait chacun sur les arcs. */
  avis: AvisArc[];
  /** Le nombre d'avis de la semaine, dans la pastille du haut. */
  total: number;
  /** Les chiffres au creux des arcs. */
  chiffres: { valeur: number; libelle: string }[];
  /** Les autres chiffres du récapitulatif, sous les arcs. */
  autresChiffres?: { valeur: number; libelle: string }[];
  /** Le projet de la semaine, posé entre les arcs et l'avis affiché. */
  children: ReactNode;
}) {
  const visibles = avis.slice(0, PLACES.length);
  const [actif, setActif] = useState(0);
  const [pause, setPause] = useState(false);

  // Sans clic, les avis défilent seuls ; la souris posée dessus les arrête.
  useEffect(() => {
    if (pause || visibles.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setActif((i) => (i + 1) % visibles.length), 6000);
    return () => clearInterval(t);
  }, [pause, visibles.length]);

  const courant = visibles[actif] ?? null;

  return (
    <div
      className={styles.arc}
      onMouseEnter={() => setPause(true)}
      onMouseLeave={() => setPause(false)}
      onFocus={() => setPause(true)}
      onBlur={() => setPause(false)}
    >
      <div className={styles.scene}>
        <svg className={styles.traits} viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true">
          <path d={`M ${50 - R_EXT} 50 A ${R_EXT} ${R_EXT} 0 0 1 ${50 + R_EXT} 50`} pathLength={1} />
          <path d={`M ${50 - R_INT} 50 A ${R_INT} ${R_INT} 0 0 1 ${50 + R_INT} 50`} pathLength={1} />
        </svg>

        <span className={styles.pastille} style={position(R_EXT, 90)}>
          {total.toLocaleString("fr-FR")} avis
        </span>

        {PLACES.map((p, i) => {
          const a = visibles[i];
          const style = { ...position(p.r, p.angle), "--i": i } as CSSProperties;
          // Les arcs ne portent que les avis mis en valeur : pas de place vide (26/12).
          if (!a) return null;
          return (
            <button
              key={a.id}
              type="button"
              className={`${styles.rond} ${i === actif ? styles.actif : ""} ${a.photo ? "" : styles.lettre}`}
              style={style}
              onClick={() => setActif(i)}
              aria-pressed={i === actif}
              aria-label={a.nom}
              title={a.nom}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {a.photo ? <img src={a.photo} alt="" /> : a.nom.trim().charAt(0).toUpperCase()}
            </button>
          );
        })}

        <dl className={styles.chiffres}>
          {chiffres.map((c) => (
            <div key={c.libelle}>
              <dd>{c.valeur.toLocaleString("fr-FR")}</dd>
              <dt>{c.libelle}</dt>
            </div>
          ))}
        </dl>
      </div>

      {autresChiffres.length > 0 && (
        <dl className={styles.autresChiffres}>
          {autresChiffres.map((c) => (
            <div key={c.libelle}>
              <dd>{c.valeur.toLocaleString("fr-FR")}</dd>
              <dt>{c.libelle}</dt>
            </div>
          ))}
        </dl>
      )}

      <div className={styles.projet}>{children}</div>

      {courant ? (
        <figure key={courant.id} className={styles.avis} aria-live="polite">
          <blockquote>{courant.texte}</blockquote>
          <figcaption>
            <strong>{courant.nom}</strong>
            {courant.quand !== "exemple" ? <> · {courant.quand}</> : null}
          </figcaption>
        </figure>
      ) : (
        total === 0 && <p className={styles.sansAvis}>Pas encore d&apos;avis : le premier est à toi.</p>
      )}
    </div>
  );
}
