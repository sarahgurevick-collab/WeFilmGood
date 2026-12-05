"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import { poussiere } from "@/lib/poussiere";
import styles from "./BoutonInverse.module.css";

/**
 * Le bouton de l'accueil. Essai du 02/12/2026 (Sarah : « quelque chose de
 * brillant, moins sérieux », « en lien avec les galaxies ») : le bouton
 * « nébuleuse » qu'elle a fourni — un dégradé qui coule doucement, et une
 * poussière d'étoiles qui jaillit au clic. Rien ne change de couleur au
 * survol (sa remarque : « colorés quand on passe la souris dessus, on ne les
 * voit pas bien »).
 * 03/12, Sarah : « encore plus festif », d'après son image — halo autour du
 * bouton, double bord de verre, trois étoiles devant le texte, gerbe plus
 * fournie au clic (grains, rayons, éclair) et une petite à l'arrivée de la
 * souris.
 * Avant : bouton plein rouge qui se vidait au survol (essai du 01/12).
 * Retour : étiquette git accueil-avant-boutons-nebuleuse.
 */
/** Les trois étoiles devant le texte : un dessin, pas un mot. */
function Etoiles() {
  const branche = "M0 -10 C1.2 -3 3 -1.2 10 0 C3 1.2 1.2 3 0 10 C-1.2 3 -3 1.2 -10 0 C-3 -1.2 -1.2 -3 0 -10 Z";
  return (
    <svg className={styles.etoiles} viewBox="0 0 30 26" aria-hidden="true">
      <path d={branche} transform="translate(18 13)" />
      <path d={branche} transform="translate(6 5) scale(0.42)" />
      <path d={branche} transform="translate(6 21) scale(0.36)" />
    </svg>
  );
}

/**
 * `rouge` (05/12, Sarah) : le même bouton, plein rouge WeFilmGood, avec ses
 * trois étoiles mais sans paillettes à l'arrivée de la souris. Il sert à
 * « Lire l'analyse » sur Mes projets ; un projet labellisé garde la nébuleuse.
 */
export default function BoutonInverse({
  href,
  children,
  rouge = false,
  rond = false,
  prefetch,
  onClick,
}: {
  /** Sans lien, un vrai bouton qui fait `onClick` (05/12 : « Trouver des idées » des mots-clés). */
  href?: string;
  onClick?: () => void;
  children: ReactNode;
  rouge?: boolean;
  /** En pilule, bouts tout ronds (05/12, Sarah, sur Mes projets). */
  rond?: boolean;
  prefetch?: boolean;
}) {
  const classe = [styles.bouton, rouge && styles.rouge, rond && styles.rond].filter(Boolean).join(" ");
  if (!href)
    return (
      <button type="button" className={classe} onClick={onClick}>
        <Etoiles />
        {children}
      </button>
    );
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={classe}
      // La gerbe du clic vient de PoussiereBoutons, pour tous les boutons du site.
      onMouseEnter={
        rouge ? undefined : (e: MouseEvent<HTMLAnchorElement>) => poussiere(e.clientX, e.clientY, 12, 0.45)
      }
    >
      <Etoiles />
      {children}
    </Link>
  );
}
