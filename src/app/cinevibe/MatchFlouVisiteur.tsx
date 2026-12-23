"use client";

import { useEffect, useRef, useState } from "react";
import MatchFlou from "./MatchFlou";

/**
 * La carte floue pour le visiteur sans compte (23/12/2026, Sarah : « OUI
 * pour la carte floue pour le visiteur sans compte »). Ses réponses ne
 * partent sur le serveur qu'à la fin : la jauge compte donc ce qui est
 * rempli dans le formulaire, dans son navigateur.
 */
export default function MatchFlouVisiteur() {
  const repere = useRef<HTMLDivElement>(null);
  const [nombre, setNombre] = useState(0);

  useEffect(() => {
    const formulaire = repere.current?.closest("form");
    if (!formulaire) return;
    const compter = () => {
      const faites = new Set<string>();
      for (const [nom, valeur] of new FormData(formulaire)) {
        if (nom.startsWith("q_") && typeof valeur === "string" && valeur.trim()) faites.add(nom.replace(/_autre$/, ""));
      }
      setNombre(faites.size);
    };
    // Après le brouillon remis dans les champs (BrouillonCineMatch).
    const minuterie = window.setTimeout(compter, 0);
    formulaire.addEventListener("input", compter);
    formulaire.addEventListener("change", compter);
    return () => {
      window.clearTimeout(minuterie);
      formulaire.removeEventListener("input", compter);
      formulaire.removeEventListener("change", compter);
    };
  }, []);

  return (
    <div ref={repere}>
      <MatchFlou nbReponses={nombre} />
    </div>
  );
}
