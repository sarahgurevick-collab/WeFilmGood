"use client";

import { useState, useTransition } from "react";
import { trancherProfessionnel, type Choix } from "./actions";

const BOUTONS: { choix: Choix; libelle: string }[] = [
  { choix: "producteur", libelle: "Producteur" },
  { choix: "auteur", libelle: "Auteur" },
  { choix: "talent", libelle: "Autre talent" },
  { choix: "cinephile", libelle: "CinéFan" },
];

/**
 * Les quatre choix d'une ligne ; le choix fait est en rouge, coché. La ligne
 * reste en place, pour ne pas sauter sous les yeux, et Sarah peut changer d'avis.
 */
export default function Trancher({ profileId }: { profileId: string }) {
  const [choisi, setChoisi] = useState<Choix | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const trancher = (choix: Choix) =>
    demarrer(async () => {
      const r = await trancherProfessionnel(profileId, choix);
      if ("ok" in r) {
        setChoisi(choix);
        setErreur(null);
      } else setErreur(r.erreur);
    });

  return (
    <span style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
      {BOUTONS.map((b) => {
        const actif = choisi === b.choix;
        return (
          <button
            key={b.choix}
            type="button"
            disabled={enCours}
            aria-pressed={actif}
            onClick={() => trancher(b.choix)}
            style={{
              padding: "5px 12px",
              fontSize: 12,
              borderRadius: 999,
              whiteSpace: "nowrap",
              cursor: enCours ? "default" : "pointer",
              border: `1px solid ${actif ? "#DA2C25" : "currentColor"}`,
              background: actif ? "#DA2C25" : "none",
              color: actif ? "#fff" : "inherit",
              fontWeight: actif ? 600 : 400,
            }}
          >
            {actif ? `✓ ${b.libelle}` : b.libelle}
          </button>
        );
      })}
      {erreur && <span style={{ fontSize: 12, color: "#DA2C25" }}>{erreur}</span>}
    </span>
  );
}
