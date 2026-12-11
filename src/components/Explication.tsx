"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import styles from "./Explication.module.css";

/**
 * Une phrase grise d'explication de la plateforme (24/11/2026, Sarah) :
 * tant que le bloc n'est pas rempli, elle reste sous les yeux ; une fois
 * qu'on a compris comment cela fonctionne (bloc rempli), elle se range
 * derrière un petit « ? » qu'un clic rouvre. Le texte ne change pas.
 */
export default function Explication({
  repliee,
  style,
  devant,
  lumiere = true,
  children,
}: {
  /** Le bloc est rempli : la phrase se range derrière le « ? ». */
  repliee: boolean;
  /** Un libellé écrit devant le « ? », sur la même ligne (11/12, Sarah : « À côté mettre la bulle "?" »). */
  devant?: ReactNode;
  /** Le « ? » en rouge avec un halo qui bat, jusqu'à sa première ouverture (11/12, Sarah :
      « sur tous les "?" un petit halo » — allumé partout, sauf demande contraire). */
  lumiere?: boolean;
  /** La marge de la phrase, reportée sur le « ? » une fois rangée. */
  style?: CSSProperties;
  children: ReactNode;
}) {
  const [vu, setVu] = useState(false);
  if (!repliee) return <>{children}</>;
  const allume = lumiere && !vu;
  return (
    <details className={styles.repli} style={style} onToggle={(e) => e.currentTarget.open && setVu(true)}>
      {devant ? (
        <summary className={styles.avecLibelle}>
          <span>{devant}</span>
          <i aria-label="Explication" className={allume ? styles.rondLumiere : undefined}>?</i>
        </summary>
      ) : (
        <summary aria-label="Explication" className={allume ? styles.rondLumiere : undefined}>?</summary>
      )}
      {children}
    </details>
  );
}
