"use client";

import { useState } from "react";
import styles from "./VideopitchLecteur.module.css";

/**
 * Le StoryPitch d'un projet, lu depuis Vimeo en marque blanche, comme
 * les masterclass. Quand l'auteur en a tourné deux — en français et en
 * anglais — un bouton permet de passer de l'un à l'autre.
 */
export default function VideopitchLecteur({
  fr,
  en,
  titre,
  langue: langueImposee,
  lien,
  auto = false,
  intitule = "StoryPitch",
}: {
  /** Ce que la vidéo est, pour les lecteurs d'écran (« Long métrage » au CinéCrush). */
  intitule?: string;
  /** Lecture automatique, son coupé (fiche projet, ligne « StoryPitch » du tambour, 06/12). */
  auto?: boolean;
  fr: string | null;
  en: string | null;
  titre: string;
  /** Langue choisie ailleurs (le bouton du cadre de la fiche projet) :
      l'interrupteur n'est alors pas affiché. */
  langue?: "fr" | "en";
  /** Une autre vidéo à lire à la place (la bande-annonce d'un film tourné,
      adresse de lecteur YouTube, Vimeo ou Dailymotion). */
  lien?: string | null;
}) {
  const [langueLocale, setLangue] = useState<"fr" | "en">(fr ? "fr" : "en");
  const langue = langueImposee ?? langueLocale;
  const vimeoId = (langue === "fr" ? fr : en) ?? fr ?? en;
  if (lien) {
    return (
      <div className={styles.lecteur}>
        <div className={styles.ecran}>
          <iframe
            key={lien}
            src={lien}
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            title={`Bande-annonce — ${titre}`}
          />
        </div>
      </div>
    );
  }
  if (!vimeoId) return null;

  return (
    <div className={styles.lecteur}>
      {fr && en && !langueImposee && (
        // L'interrupteur de WFG 1 : rouge, le texte d'un côté, le rond de
        // l'autre. Il affiche la langue en cours ; un clic passe à l'autre.
        <button
          type="button"
          role="switch"
          aria-checked={langue === "en"}
          aria-label="StoryPitch en anglais"
          title={langue === "fr" ? "Voir la version anglaise" : "Voir la version française"}
          className={`${styles.interrupteur} ${langue === "en" ? styles.anglais : ""}`}
          onClick={() => setLangue(langue === "fr" ? "en" : "fr")}
        >
          <span className={styles.texte}>{langue === "fr" ? "FR" : "EN"}</span>
          <span className={styles.rond} aria-hidden="true" />
        </button>
      )}
      <div className={styles.ecran}>
        <iframe
          key={vimeoId}
          src={`https://player.vimeo.com/video/${vimeoId}${auto ? "?autoplay=1&muted=1" : ""}`}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          title={`${intitule} — ${titre}`}
        />
      </div>
    </div>
  );
}
