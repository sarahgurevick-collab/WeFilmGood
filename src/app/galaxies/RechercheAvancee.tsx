"use client";

import { useEffect, useState } from "react";
import { nombreDeFiltres } from "./filtres";
import { COULEUR, FAMILLES, tagCache, useFiltres, type Famille } from "./tags";
import styles from "./projets.module.css";

// Le mot de chaque menu (maquette de Sarah, 01/01/2027).
const NOM: Record<Famille, string> = {
  format: "Format",
  genre: "Genre",
  audience: "Public visé",
  budget: "Budget",
};

/**
 * Les filtres des projets, sous la barre de recherche. Depuis le 01/01/2027
 * (maquette de Sarah) : un menu déroulant par famille, à la place du cadre
 * « Recherche avancée » et de ses lignes de tags. Un seul choix par menu
 * (« il serait plus simple de ne pas autoriser le choix multiple ») : on
 * touche son choix, la liste se filtre tout de suite et le bouton prend le
 * nom et la couleur du choix (format bleu, genre rouge). Toucher de nouveau
 * le choix le retire. Au téléphone, le menu monte depuis le bas de l'écran.
 * Les filtres s'ajoutent à la recherche par mot, ils ne la remplacent pas.
 */
export default function RechercheAvancee() {
  const ctx = useFiltres();
  const [ouvert, setOuvert] = useState<Famille | null>(null);
  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOuvert(null);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [ouvert]);
  if (!ctx) return null;
  const { filtres, tags, choisir, effacer } = ctx;
  const actifs = nombreDeFiltres(filtres);

  return (
    <div className={styles.filtres}>
      {FAMILLES.map((famille) => {
        const options = tags.filter((t) => t.famille === famille && !tagCache(t, filtres));
        if (options.length === 0) return null;
        const choisi = options.find((t) => t.valeur === filtres[famille]);
        const estOuvert = ouvert === famille;
        return (
          <div key={famille} className={`${styles.filtreZone} ${COULEUR[famille]}`}>
            <button
              type="button"
              className={`${styles.filtre} ${choisi ? styles.filtreChoisi : ""}`}
              aria-haspopup="listbox"
              aria-expanded={estOuvert}
              aria-label={choisi ? `${NOM[famille]} : ${choisi.libelle}` : NOM[famille]}
              onClick={() => setOuvert(estOuvert ? null : famille)}
            >
              {choisi ? choisi.libelle : NOM[famille]}
              <svg className={styles.filtreFleche} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            {estOuvert && (
              <>
                <div className={styles.filtreVoile} onClick={() => setOuvert(null)} aria-hidden="true" />
                <div className={styles.filtreMenu} role="listbox" aria-label={NOM[famille]}>
                  <div className={styles.filtreTitre}>
                    {NOM[famille]}
                    <button type="button" className={styles.filtreFermer} onClick={() => setOuvert(null)} aria-label="Fermer">
                      ×
                    </button>
                  </div>
                  {options.map((t) => {
                    const actif = t.valeur === filtres[famille];
                    return (
                      <button
                        key={t.valeur}
                        type="button"
                        role="option"
                        aria-selected={actif}
                        className={`${styles.filtreOption} ${actif ? styles.filtreOptionChoisie : ""}`}
                        onClick={() => {
                          setOuvert(null);
                          choisir(famille, actif ? null : t.valeur);
                        }}
                      >
                        {t.libelle}
                        {actif && <span aria-hidden="true">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        );
      })}

      {/* Retirés du panneau le 30/09 (décision de Sarah) : « Signé, tourné
          ou primé », « Équipe déjà en place », « Sélection de la Maison des
          Scénaristes » et « Comédien·ne envisagé·e ». Les filtres existent
          toujours dans l'adresse (?bandeau=…), pour un futur emplacement. */}

      {actifs > 0 && (
        <button type="button" className={styles.filtreEffacer} onClick={effacer}>
          <span aria-hidden="true">×</span> Réinitialiser
        </button>
      )}
    </div>
  );
}
