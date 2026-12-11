"use client";

import { useState } from "react";
import CaseCguv from "./CaseCguv";

/**
 * « Envoyer à la lecture » avec la case des CGUV (11/12, Sarah). Le bouton
 * est dans le formulaire des documents, qui sert aussi à enregistrer : la
 * case n'y est donc pas obligatoire pour le navigateur, mais le bouton reste
 * grisé tant qu'elle n'est pas cochée. Le serveur le vérifie aussi.
 */
export default function EnvoiLectureCguv({
  className,
  children,
  caseVisible = true,
}: {
  className: string;
  children: React.ReactNode;
  /** Faux pour une lecture en réserve, déjà payée : rien à accepter. */
  caseVisible?: boolean;
}) {
  const [coche, setCoche] = useState(false);
  return (
    <>
      {caseVisible ? (
        <CaseCguv requise={false} checked={coche} onChange={setCoche} style={{ margin: "8px 0" }} />
      ) : (
        <input type="hidden" name="cguv" value="oui" />
      )}
      <button type="submit" name="envoyer" value="1" className={className} disabled={caseVisible && !coche}>
        {children}
      </button>
    </>
  );
}
