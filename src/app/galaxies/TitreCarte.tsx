"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Le titre d'une carte des Galaxies : toujours en majuscules (03/12/2026,
 * Sarah : « le titre en majuscules se lit mieux »). S'il ne tient pas sur
 * une ligne, il reste en majuscules mais s'écrit un peu plus petit (08/12,
 * Sarah). Avant le 08/12, un titre trop long restait comme l'auteur l'avait
 * écrit : d'où un mélange de majuscules et de minuscules d'une carte à
 * l'autre. La mesure se refait quand la carte change de largeur.
 */
export default function TitreCarte({
  className,
  toujours = false,
  children,
}: {
  className?: string;
  /** Le CinéCrush de la semaine : toujours en majuscules, même sur deux lignes (03/12, Sarah). */
  toujours?: boolean;
  children: ReactNode;
}) {
  const titre = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const el = titre.current;
    if (!el || toujours) return;
    const mesurer = () => {
      el.style.fontSize = "";
      const style = getComputedStyle(el);
      const taille = parseFloat(style.fontSize) || 20;
      const ligne = parseFloat(style.lineHeight) || taille * 1.2;
      if (el.offsetHeight > ligne * 1.5) el.style.fontSize = `${Math.round(taille * 0.82)}px`;
    };
    mesurer();
    let largeur = el.clientWidth;
    const veille = new ResizeObserver(() => {
      if (el.clientWidth === largeur) return;
      largeur = el.clientWidth;
      mesurer();
    });
    veille.observe(el);
    document.fonts?.ready.then(mesurer).catch(() => {});
    return () => veille.disconnect();
  }, [children, toujours]);

  return (
    <strong ref={titre} className={className} style={{ textTransform: "uppercase" }}>
      {children}
    </strong>
  );
}
