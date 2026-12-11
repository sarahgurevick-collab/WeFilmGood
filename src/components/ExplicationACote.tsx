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
  return (
    <>
      <div className={styles.aCote}>
        {children}
        <button
          type="button"
          className={ouvert ? `${styles.rond} ${styles.rondOuvert}` : styles.rond}
          aria-label="Explication"
          aria-expanded={ouvert}
          onClick={() => setOuvert((o) => !o)}
        >
          ?
        </button>
      </div>
      {ouvert && <div className={styles.texteACote}>{texte}</div>}
    </>
  );
}
