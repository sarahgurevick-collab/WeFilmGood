"use client";

import { useState, type ReactNode } from "react";
import styles from "./Explication.module.css";

/**
 * Le « ? » posé à côté d'un bouton (11/12/2026, Sarah : « Je mettrais la
 * bulle "?" avec ce texte », près de « Envoyer à la lecture »). Un clic
 * ouvre le texte sous le bouton, sur toute la largeur ; un second le range.
 */
export default function ExplicationACote({ children, texte }: { children?: ReactNode; texte: ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  // Un halo rouge bat autour du « ? » tant qu'il n'a pas été ouvert (11/12, Sarah :
  // « une petite lumière ou quelque chose qui attire l'œil sur cette bulle »).
  const [vu, setVu] = useState(false);
  return (
    <>
      <div className={styles.aCote}>
        {children}
        <button
          type="button"
          className={[styles.rond, ouvert && styles.rondOuvert, !vu && styles.rondLumiere].filter(Boolean).join(" ")}
          aria-label="Explication"
          aria-expanded={ouvert}
          onClick={() => {
            setVu(true);
            setOuvert((o) => !o);
          }}
        >
          ?
        </button>
      </div>
      {ouvert && <div className={styles.texteACote}>{texte}</div>}
    </>
  );
}
