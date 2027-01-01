"use client";

import { useEffect, useState, type ReactNode } from "react";
import styles from "./projets.module.css";

export type ChoixDeMenu = { valeur: string; libelle: string; icone?: ReactNode };

/**
 * Un filtre des Galaxies en menu déroulant (01/01/2027, maquette de Sarah) :
 * un seul choix par menu. On touche son choix, le bouton prend son nom et la
 * couleur de sa famille ; le toucher de nouveau le retire. Au téléphone, le
 * menu monte depuis le bas de l'écran.
 */
export default function MenuFiltre({
  nom,
  couleur,
  choix,
  valeur,
  onChoisir,
}: {
  nom: string;
  /** La classe de couleur de la famille (tagBleu, tagRouge…). */
  couleur: string;
  choix: ChoixDeMenu[];
  valeur: string | null;
  onChoisir: (valeur: string | null) => void;
}) {
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOuvert(false);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [ouvert]);
  if (choix.length === 0) return null;
  const choisi = choix.find((c) => c.valeur === valeur);

  return (
    <div className={`${styles.filtreZone} ${couleur}`}>
      <button
        type="button"
        className={`${styles.filtre} ${choisi ? styles.filtreChoisi : ""}`}
        aria-haspopup="listbox"
        aria-expanded={ouvert}
        aria-label={choisi ? `${nom} : ${choisi.libelle}` : nom}
        onClick={() => setOuvert(!ouvert)}
      >
        {choisi ? choisi.libelle : nom}
        <svg className={styles.filtreFleche} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {ouvert && (
        <>
          <div className={styles.filtreVoile} onClick={() => setOuvert(false)} aria-hidden="true" />
          <div className={styles.filtreMenu} role="listbox" aria-label={nom}>
            <div className={styles.filtreTitre}>
              {nom}
              <button type="button" className={styles.filtreFermer} onClick={() => setOuvert(false)} aria-label="Fermer">
                ×
              </button>
            </div>
            {choix.map((c) => {
              const actif = c.valeur === valeur;
              return (
                <button
                  key={c.valeur}
                  type="button"
                  role="option"
                  aria-selected={actif}
                  className={`${styles.filtreOption} ${actif ? styles.filtreOptionChoisie : ""}`}
                  onClick={() => {
                    setOuvert(false);
                    onChoisir(actif ? null : c.valeur);
                  }}
                >
                  <span className={styles.filtreOptionTexte}>
                    {c.icone}
                    {c.libelle}
                  </span>
                  {actif && <span aria-hidden="true">✓</span>}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/** « × Réinitialiser », à la suite des menus dès qu'un filtre est actif. */
export function Reinitialiser({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={styles.filtreEffacer} onClick={onClick}>
      <span aria-hidden="true">×</span> Réinitialiser
    </button>
  );
}
