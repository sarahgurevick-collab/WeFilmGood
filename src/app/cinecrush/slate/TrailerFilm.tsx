"use client";

import { useEffect, useState } from "react";
import styles from "./slate.module.css";

/**
 * Le trailer du film d'une semaine finie, sur le Line-up (30/12/2026, Sarah :
 * « garder la trace du film avec le titre du projet, le réalisateur et le
 * trailer »). Il s'ouvre par-dessus la page et se ferme par la croix.
 */
export default function TrailerFilm({ adresse, titre }: { adresse: string; titre: string }) {
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOuvert(false);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [ouvert]);
  return (
    <>
      <button type="button" className={styles.trailer} onClick={() => setOuvert(true)}>
        ▶ Trailer
      </button>
      {ouvert && (
        <div className={styles.trailerFond} role="dialog" aria-modal="true" aria-label={`Trailer — ${titre}`} onClick={() => setOuvert(false)}>
          <div className={styles.trailerEcran} onClick={(e) => e.stopPropagation()}>
            <iframe src={adresse} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen title={`Trailer — ${titre}`} />
            <button type="button" className={styles.trailerFermer} aria-label="Fermer" onClick={() => setOuvert(false)}>
              ×
            </button>
          </div>
        </div>
      )}
    </>
  );
}
