"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import styles from "./BoutonInverse.module.css";

/**
 * Le bouton de l'accueil. Essai du 02/12/2026 (Sarah : « quelque chose de
 * brillant, moins sérieux », « en lien avec les galaxies ») : le bouton
 * « nébuleuse » qu'elle a fourni — un dégradé qui coule doucement, et une
 * poussière d'étoiles qui jaillit au clic. Rien ne change de couleur au
 * survol (sa remarque : « colorés quand on passe la souris dessus, on ne les
 * voit pas bien »).
 * Avant : bouton plein rouge qui se vidait au survol (essai du 01/12).
 * Retour : étiquette git accueil-avant-boutons-nebuleuse.
 */
const COULEURS = ["#22d3ee", "#a855f7", "#fbbf24", "#f472b6", "#ffffff"];

function poussiere(x: number, y: number, nombre = 24) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < nombre; i++) {
    const p = document.createElement("span");
    const angle = Math.random() * Math.PI * 2;
    const distance = 35 + Math.random() * 75;
    const taille = 4 + Math.random() * 5;
    const couleur = COULEURS[Math.floor(Math.random() * COULEURS.length)];
    Object.assign(p.style, {
      position: "fixed",
      zIndex: "9999",
      pointerEvents: "none",
      borderRadius: "50%",
      left: `${x}px`,
      top: `${y}px`,
      width: `${taille}px`,
      height: `${taille}px`,
      background: couleur,
      boxShadow: `0 0 8px ${couleur}`,
    });
    document.body.appendChild(p);
    p.animate(
      [
        { opacity: 1, transform: "translate(0, 0) scale(1)" },
        {
          opacity: 0,
          transform: `translate(${Math.cos(angle) * distance}px, ${Math.sin(angle) * distance}px) scale(0.1)`,
        },
      ],
      { duration: 800, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "forwards" },
    );
    setTimeout(() => p.remove(), 850);
  }
}

export default function BoutonInverse({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={styles.bouton}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => poussiere(e.clientX, e.clientY)}
    >
      {children}
    </Link>
  );
}
