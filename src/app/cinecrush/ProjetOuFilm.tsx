"use client";

import { useState, type ReactNode } from "react";
import styles from "./cinecrush.module.css";

/**
 * Le bouton à deux positions du CinéCrush (26/12, Sarah : « un bouton avec
 * 2 positions déjà utilisé sur le site », « Comme Pro / CinéFan ») : le même
 * que celui de l'accueil. Une position montre le projet de la
 * semaine, l'autre le long métrage proche.
 */
export default function ProjetOuFilm({ projet, film }: { projet: ReactNode; film: ReactNode }) {
  const [voirFilm, setVoirFilm] = useState(false);
  return (
    <>
      <div className={`${styles.deuxPositions} ${voirFilm ? styles.deuxPositionsFilm : ""}`} role="group" aria-label="Projet ou long métrage">
        <button type="button" aria-pressed={!voirFilm} onClick={() => setVoirFilm(false)}>
          Projet
        </button>
        <button type="button" aria-pressed={voirFilm} onClick={() => setVoirFilm(true)}>
          Long métrage
        </button>
      </div>
      {/* Le projet reste dans la page, seulement caché : sa vidéo ne repart
          pas de zéro quand on revient dessus. */}
      <div hidden={voirFilm}>{projet}</div>
      {voirFilm && film}
    </>
  );
}
