"use client";

import { useEffect } from "react";
import { poussiere } from "@/lib/poussiere";

/**
 * La gerbe d'étoiles au clic, pour tous les boutons « nébuleuse » du site
 * (03/12/2026, Sarah : « Mets les boutons nébuleuse sur tout le site »).
 * Un seul écouteur pour toute la page : un bouton est « nébuleuse » quand son
 * animation porte ce nom (form.module.css, BoutonInverse.module.css).
 */
export default function PoussiereBoutons() {
  useEffect(() => {
    const auClic = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.("button, a");
      if (!el || (el as HTMLButtonElement).disabled) return;
      if (!getComputedStyle(el).animationName.includes("nebuleuse")) return;
      // Un clic au clavier n'a pas de position : la gerbe part du centre du bouton.
      const r = el.getBoundingClientRect();
      const x = e.clientX || r.left + r.width / 2;
      const y = e.clientY || r.top + r.height / 2;
      poussiere(x, y);
    };
    document.addEventListener("click", auClic);
    return () => document.removeEventListener("click", auClic);
  }, []);
  return null;
}
