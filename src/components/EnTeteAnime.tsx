"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ENGAGEMENTS, ROUGE_WFG } from "@/lib/engagements";
import { useEngagement } from "@/lib/useEngagement";
import styles from "./EnTeteAnime.module.css";
import { EMPLACEMENT_ENTETE } from "./useEmplacementEntete";
import { FILM_PROCHE, elementsDeLAccueil } from "./elements-menu";

const ETATS = ENGAGEMENTS;

const DELAI_APRES_SCROLL_MS = 500;

/** La pastille de « Film proche » (01/12) : un film nouveau est arrivé sur la page d'un projet. */
const PASTILLE = {
  display: "inline-block",
  minWidth: 20,
  height: 20,
  marginLeft: 8,
  padding: "0 6px",
  borderRadius: 999,
  background: ROUGE_WFG,
  color: "#fff",
  fontSize: 12,
  fontWeight: 800,
  lineHeight: "20px",
  textAlign: "center",
  verticalAlign: "middle",
} as const;

/**
 * Bande blanche de l'accueil. Le logo est le fichier original de la
 * marque, utilisé comme pochoir pour prendre la couleur de l'engagement
 * en cours — plus aucune reconstitution approximative.
 *
 * La bande se masque pendant le défilement pour ne pas gêner la lecture
 * des vignettes, et revient dès que ça s'arrête.
 */
export default function EnTeteAnime({
  connecte,
  filmProche = null,
  entree = "/galaxies",
  portrait = null,
}: {
  connecte: boolean;
  /** Le portrait du membre connecté, à la place du bonhomme (07/12, Sarah). */
  portrait?: { photo: string | null; lettre: string } | null;
  filmProche?: number | null;
  /** Où mène le bonhomme pour un membre déjà connecté (02/12, Sarah : « la
      2e fois, on arrive sur la Galaxie », plus sur le profil) : la même
      page qu'après une connexion. */
  entree?: string;
}) {
  // Couleur : l'horloge commune (var(--engagement)), celle des boutons.
  // La mention (« for Planet »…) est relue sur cette même horloge.
  const lien = useRef<HTMLAnchorElement>(null);
  const index = useEngagement(lien);
  const [visible, setVisible] = useState(true);
  const [menuOuvert, setMenuOuvert] = useState(false);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOuvert) return;

    const surClicExterieur = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOuvert(false);
      }
    };

    document.addEventListener("mousedown", surClicExterieur);
    return () => document.removeEventListener("mousedown", surClicExterieur);
  }, [menuOuvert]);


  useEffect(() => {
    const surScroll = () => {
      setVisible(false);
      if (minuteur.current) clearTimeout(minuteur.current);
      minuteur.current = setTimeout(() => setVisible(true), DELAI_APRES_SCROLL_MS);
    };

    window.addEventListener("scroll", surScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", surScroll);
      if (minuteur.current) clearTimeout(minuteur.current);
    };
  }, []);

  const etat = ETATS[index];

  return (
    <div className={`${styles.bande} ${visible ? "" : styles.cachee}`}>
      <Link href="/" ref={lien} className={styles.lien} style={{ color: "var(--engagement, #da2c25)" }}>
        <span className={styles.logo} aria-label="WeFilmGood" role="img" />
        <span className={styles.etiquetteLogo}>Accueil</span>

        {/* Même réserve de place que dans la barre noire : la mention
            change toutes les 3,6 secondes, le menu ne doit pas suivre. */}
        <span className={styles.zoneAccroche}>
          <span className={styles.gabaritAccroche} aria-hidden="true">
            for Humanity
          </span>
          {etat.mention && <span className={styles.accroche}>{etat.mention}</span>}
        </span>
      </Link>

      <nav className={styles.nav}>
        {/* Mira et la traduction viennent s'y ranger (Assistant.tsx,
            Traduction.tsx), pour les membres et, depuis le 15/11, pour les
            visiteurs de l'accueil (Sarah). */}
        <div {...{ [EMPLACEMENT_ENTETE]: "" }} className={styles.outils} />

        <div className={styles.menuConteneur} ref={menuRef}>
          <button
            type="button"
            className={styles.navIcone}
            aria-label="Menu"
            aria-expanded={menuOuvert}
            onClick={() => setMenuOuvert((o) => !o)}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
            <span className={styles.etiquette}>Menu</span>
            {(filmProche ?? 0) > 0 && <span style={PASTILLE}>{filmProche}</span>}
          </button>

          {menuOuvert && (
            <ul className={styles.menuDeroule}>
              {elementsDeLAccueil(filmProche !== null).map((el) => (
                <li key={el.href}>
                  <Link href={el.href} onClick={() => setMenuOuvert(false)}>
                    {"special" in el && el.special ? (
                      <>
                        <span style={{ color: ROUGE_WFG }}>Ciné</span>
                        <span style={{ color: "var(--engagement, #da2c25)" }}>{el.label.replace(/^Ciné/, "")}</span>
                      </>
                    ) : (
                      el.label
                    )}
                    {el.href === FILM_PROCHE.href && (filmProche ?? 0) > 0 && <span style={PASTILLE}>{filmProche}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <span className={styles.separateur} aria-hidden="true" />

        <Link
          href={connecte ? entree : "/connexion"}
          className={styles.navIcone}
          aria-label={connecte ? (entree.startsWith("/admin") ? "Administration" : "Galaxies") : "Connexion"}
        >
          {connecte && portrait ? (
            <span className={`${styles.portrait} ${portrait.photo ? "" : styles.portraitLettre}`} aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {portrait.photo ? <img src={portrait.photo} alt="" /> : portrait.lettre}
            </span>
          ) : (
          <svg viewBox="0 0 48 48" width="26" height="26" aria-hidden="true">
            <defs>
              <clipPath id="rond-compte">
                <circle cx="24" cy="24" r="22" />
              </clipPath>
            </defs>
            <circle cx="24" cy="24" r="22" fill="#3b7fc4" />
            <g clipPath="url(#rond-compte)">
              <circle cx="24" cy="19" r="7.5" fill="#fff" />
              <path d="M9 44c0-8.5 6.5-14 15-14s15 5.5 15 14" fill="#fff" />
            </g>
          </svg>
          )}
          <span className={styles.etiquette}>
            {connecte ? "Mon profil" : "Connexion"}
          </span>
        </Link>
      </nav>
    </div>
  );
}
