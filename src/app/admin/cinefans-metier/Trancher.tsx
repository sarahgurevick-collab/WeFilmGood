"use client";

import { useState, useTransition } from "react";
import formStyles from "@/components/form.module.css";
import { trancherCinefan, type Choix } from "./actions";

const BOUTONS: { choix: Choix; libelle: string }[] = [
  { choix: "producteur", libelle: "Producteur" },
  { choix: "auteur", libelle: "Auteur" },
  { choix: "talent", libelle: "Autre talent" },
  { choix: "cinephile", libelle: "CinéFan" },
];

/** Les quatre boutons d'une ligne ; le choix fait est en rouge. */
export default function Trancher({ profileId }: { profileId: string }) {
  const [choisi, setChoisi] = useState<Choix | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const trancher = (choix: Choix) =>
    demarrer(async () => {
      const r = await trancherCinefan(profileId, choix);
      if ("ok" in r) {
        setChoisi(choix);
        setErreur(null);
      } else setErreur(r.erreur);
    });

  return (
    <span style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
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
              cursor: enCours ? "default" : "pointer",
              border: `1px solid ${actif ? "#DA2C25" : "currentColor"}`,
              background: actif ? "#DA2C25" : "none",
              color: actif ? "#fff" : "inherit",
              fontWeight: actif ? 600 : 400,
            }}
          >
            {b.libelle}
          </button>
        );
      })}
      {erreur && <span className={formStyles.error} style={{ fontSize: 12 }}>{erreur}</span>}
    </span>
  );
}
