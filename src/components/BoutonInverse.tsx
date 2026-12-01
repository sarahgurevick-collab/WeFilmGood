"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import styles from "./BoutonInverse.module.css";

/**
 * Le bouton de l'accueil (essai du 01/12/2026, Sarah : « on ne voit pas les
 * boutons », « l'inverse de ceux du site »). Le bouton du site est vide, bordé
 * de rouge, et se remplit au survol ; celui-ci est plein au repos et se vide
 * au survol. À droite, une flèche dans un rond blanc, qui se tourne vers la
 * souris où qu'elle soit (modèle « Get Started Button » de 21st.dev) ; sur
 * téléphone, elle pointe à droite.
 * Retour : étiquette git accueil-avant-boutons-inverses.
 */
export default function BoutonInverse({ href, children }: { href: string; children: ReactNode }) {
  const fleche = useRef<SVGSVGElement>(null);

  useEffect(() => {
    // Pas de souris, ou mouvements réduits demandés : la flèche reste à droite.
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let image = 0;
    const suivre = (e: PointerEvent) => {
      cancelAnimationFrame(image);
      image = requestAnimationFrame(() => {
        const el = fleche.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const angle = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
        el.style.transform = `rotate(${angle}rad)`;
      });
    };
    window.addEventListener("pointermove", suivre, { passive: true });
    return () => {
      window.removeEventListener("pointermove", suivre);
      cancelAnimationFrame(image);
    };
  }, []);

  return (
    <Link href={href} className={styles.bouton}>
      {children}
      <span className={styles.rond} aria-hidden="true">
        <svg ref={fleche} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </Link>
  );
}
