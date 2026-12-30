"use client";

import { useState, useTransition } from "react";
import { passerProducteur } from "./actions";

/** Le bouton de la ligne : la ligne reste en place, marquée, pour ne pas sauter sous les yeux. */
export default function PasserProducteur({ profileId, libelle }: { profileId: string; libelle: string }) {
  const [fait, setFait] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const valider = () =>
    demarrer(async () => {
      const r = await passerProducteur(profileId);
      if ("ok" in r) {
        setFait(true);
        setErreur(null);
      } else setErreur(r.erreur);
    });

  return (
    <span style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
      <button
        type="button"
        disabled={enCours || fait}
        onClick={valider}
        style={{
          padding: "6px 14px",
          fontSize: 13,
          borderRadius: 999,
          border: "1px solid #DA2C25",
          background: fait ? "none" : "#DA2C25",
          color: fait ? "#DA2C25" : "#fff",
          fontWeight: 600,
          whiteSpace: "nowrap",
          cursor: enCours || fait ? "default" : "pointer",
        }}
      >
        {fait ? `✓ ${libelle}` : libelle}
      </button>
      {erreur && <span style={{ fontSize: 12, color: "#DA2C25" }}>{erreur}</span>}
    </span>
  );
}
