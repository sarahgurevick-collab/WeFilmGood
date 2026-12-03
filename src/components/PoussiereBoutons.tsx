"use client";

import { useEffect } from "react";
import { constellation, poussiere } from "@/lib/poussiere";

/**
 * Les effets au clic des boutons « de l'espace » (03/12/2026, Sarah), avec
 * un seul écouteur pour toute la page :
 * - les boutons du site (form.module.css, repère --bouton-espace) : le mot
 *   s'efface et une constellation se dessine à sa place ;
 * - les boutons « nébuleuse » de l'accueil (BoutonInverse, reconnus à leur
 *   animation) : une gerbe de poussière d'étoiles.
 */
export default function PoussiereBoutons() {
  useEffect(() => {
    const auClic = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("button, a");
      if (!el || (el as HTMLButtonElement).disabled) return;
      const style = getComputedStyle(el);
      if (style.getPropertyValue("--bouton-espace").trim() === "constellation") {
        constellation(el);
        return;
      }
      if (!style.animationName.includes("nebuleuse")) return;
      // Un clic au clavier n'a pas de position : la gerbe part du centre du bouton.
      const r = el.getBoundingClientRect();
      poussiere(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2);
    };
    document.addEventListener("click", auClic);
    return () => document.removeEventListener("click", auClic);
  }, []);
  return null;
}
