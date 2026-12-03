"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { constellation, poussiere } from "@/lib/poussiere";

/**
 * Les effets au clic des boutons « de l'espace » (03/12/2026, Sarah), avec
 * un seul écouteur pour toute la page :
 * - les boutons du site (form.module.css, repère --bouton-espace) : le mot
 *   s'efface et une constellation se dessine à sa place ;
 * - les boutons « nébuleuse » de l'accueil (BoutonInverse, reconnus à leur
 *   animation) : une gerbe de poussière d'étoiles.
 */
/** Le temps de voir les cinq étoiles s'allumer avant de changer de page. */
const ATTENTE_LIEN = 700;

export default function PoussiereBoutons() {
  const router = useRouter();
  useEffect(() => {
    const auClic = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("button, a");
      if (!el || (el as HTMLButtonElement).disabled) return;
      const style = getComputedStyle(el);
      if (style.getPropertyValue("--bouton-espace").trim() === "constellation") {
        // Un lien (« Rejoins-nous », 03/12, Sarah) changeait de page avant
        // que le dessin ait eu le temps de paraître, et les étoiles se
        // retrouvaient sur la page suivante. La page attend donc que la
        // constellation soit dessinée. Clic ordinaire sur un lien du site
        // seulement : un nouvel onglet ou un téléchargement ne changent pas.
        const lien = el instanceof HTMLAnchorElement ? el : null;
        const interne =
          lien !== null &&
          !lien.dataset.constellation &&
          lien.origin === window.location.origin &&
          !lien.target &&
          !lien.hasAttribute("download") &&
          e.button === 0 &&
          !e.metaKey &&
          !e.ctrlKey &&
          !e.shiftKey &&
          !e.altKey &&
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (lien && lien.dataset.constellation) {
          // second clic pendant le dessin : on part une seule fois
          e.preventDefault();
          return;
        }
        constellation(el);
        if (interne && lien && lien.dataset.constellation) {
          e.preventDefault();
          const vers = lien.pathname + lien.search + lien.hash;
          window.setTimeout(() => router.push(vers), ATTENTE_LIEN);
        }
        return;
      }
      if (!style.animationName.includes("nebuleuse")) return;
      // Un clic au clavier n'a pas de position : la gerbe part du centre du bouton.
      const r = el.getBoundingClientRect();
      poussiere(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2);
    };
    // En phase de capture : il faut retenir le lien avant qu'il ne parte.
    document.addEventListener("click", auClic, true);
    return () => document.removeEventListener("click", auClic, true);
  }, [router]);
  return null;
}
