"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Le titre d'une carte des Galaxies (03/12/2026, Sarah : « le titre en
 * majuscules se lit mieux ») : en majuscules par défaut. Une seule
 * exception : s'il ne tient pas sur une ligne, il reste comme l'auteur l'a
 * écrit. La mesure se refait quand la carte change de largeur.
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
      el.style.textTransform = "uppercase";
      const ligne = parseFloat(getComputedStyle(el).lineHeight) || 24;
      if (el.offsetHeight > ligne * 1.5) el.style.textTransform = "none";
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
