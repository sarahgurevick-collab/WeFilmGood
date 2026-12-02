"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ROUGE_WFG } from "@/lib/engagements";
import { FILM_PROCHE, FILM_PROCHE_NOUVEAU, MENU_DU_MEMBRE, elementsDeLaBarre } from "./elements-menu";
import styles from "./BarreNav.module.css";

/**
 * Le « Menu » de la barre noire (24/11/2026, Sarah : « un menu comme sur
 * WFG 1 »). La même liste que celui de la bande blanche. CinéCrush y est
 * rangé plutôt qu'affiché en onglet : le voir en haut tout le temps peut
 * lasser l'auteur dont le projet n'est pas assez abouti pour en bénéficier.
 * Rien n'y respire : le rappel du CinéCrush reste sur la carte des Galaxies.
 * Sur téléphone, la barre est en bas : la liste s'ouvre vers le haut.
 *
 * « Film proche » (01/12/2026) n'y figure que pour qui a un projet
 * (filmProche non null) ; le nombre est celui de ses projets où un film
 * nouveau est arrivé : pastille sur « Menu » et sur la ligne.
 */
export default function MenuBarre({
  filmProche = null,
  membre = null,
  profilActif = false,
  adherent = false,
}: {
  /** Un soleil dans sa barre (adhérent, ou Pack en cours) : pas de ligne
      « Adhésion », le soleil y mène (02/12, Sarah). Elle revient quand le
      Pack est épuisé. */
  adherent?: boolean;
  filmProche?: number | null;
  /** Le membre connecté (02/12/2026, Sarah) : le bouton montre alors son
      portrait à côté des trois traits, et la liste commence par son profil.
      Il remplace l'onglet « Mon profil ». null : un visiteur, les trois
      traits seuls. Retour : étiquette barre-avant-bouton-profil-menu. */
  membre?: { photo: string | null; lettre: string } | null;
  /** La page ouverte est celle du profil : le bouton est marqué. */
  profilActif?: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOuvert(false);
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOuvert(false);
    };
    document.addEventListener("mousedown", dehors);
    window.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("mousedown", dehors);
      window.removeEventListener("keydown", touche);
    };
  }, [ouvert]);

  return (
    <div className={styles.menu} ref={ref}>
      {/* Les trois traits de la bande blanche de l'accueil (01/12, Sarah),
          à la place du mot « Menu » et de son chevron. */}
      <button
        type="button"
        className={`${profilActif ? styles.ongletActif : styles.onglet} ${styles.menuBouton}`}
        aria-label={membre ? "Mon profil et Menu" : "Menu"}
        title={membre ? "Mon profil · Menu" : "Menu"}
        aria-expanded={ouvert}
        onClick={() => setOuvert((o) => !o)}
      >
        {membre && (
          <span className={`${styles.menuPortrait} ${membre.photo ? "" : styles.menuPortraitLettre}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {membre.photo ? <img src={membre.photo} alt="" /> : membre.lettre}
          </span>
        )}
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
        {(filmProche ?? 0) > 0 && (
          <span className={styles.pastille}>
            {filmProche}
            <span className={styles.lecteurEcran}> {FILM_PROCHE_NOUVEAU}</span>
          </span>
        )}
      </button>
      {ouvert && (
        <ul className={styles.menuListe}>
          {membre &&
            MENU_DU_MEMBRE.map((el, i) => (
              <li key={el.href} className={i === MENU_DU_MEMBRE.length - 1 ? styles.menuFinMembre : undefined}>
                <Link href={el.href} onClick={() => setOuvert(false)}>
                  {el.label}
                </Link>
              </li>
            ))}
          {elementsDeLaBarre(filmProche !== null, membre !== null, adherent).map((el) => (
            <li key={el.href}>
              <Link href={el.href} onClick={() => setOuvert(false)}>
                {el.special ? (
                  <span className="notranslate" translate="no">
                    <span style={{ color: ROUGE_WFG }}>Ciné</span>
                    <span style={{ color: "var(--engagement, #da2c25)" }}>{el.label.replace(/^Ciné/, "")}</span>
                  </span>
                ) : (
                  el.label
                )}
                {el.href === FILM_PROCHE.href && (filmProche ?? 0) > 0 && <span className={styles.pastille}>{filmProche}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
