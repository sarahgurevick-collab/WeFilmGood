"use client";

import { useState, useTransition } from "react";
import formStyles from "@/components/form.module.css";
import { deciderDecor } from "./actions";

type Statut = "a_voir" | "accepte" | "refuse";

/** Le mot d'une ligne (corrigeable tant qu'il est nouveau) et ses deux boutons. */
export default function TrierDecor({
  id,
  labelInitial,
  dejaMot,
  statutInitial,
}: {
  id: number;
  labelInitial: string;
  dejaMot: boolean;
  statutInitial: Statut;
}) {
  const [label, setLabel] = useState(labelInitial);
  const [statut, setStatut] = useState<Statut>(statutInitial);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const decider = (decision: Statut) =>
    demarrer(async () => {
      const r = await deciderDecor(id, decision, dejaMot ? undefined : label);
      if ("ok" in r) {
        setStatut(decision);
        setErreur(null);
      } else setErreur(r.erreur);
    });

  const rond = (plein: boolean) =>
    ({
      padding: "6px 14px",
      fontSize: 13,
      borderRadius: 999,
      border: "1px solid #DA2C25",
      background: plein ? "#DA2C25" : "none",
      color: plein ? "#fff" : "#DA2C25",
      fontWeight: 600,
      cursor: enCours ? "default" : "pointer",
    }) as const;

  return (
    <span style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
      {dejaMot || statut === "accepte" ? (
        <span style={{ fontSize: 14, minWidth: 240 }}>{label}</span>
      ) : (
        <input
          type="text"
          aria-label="Mot"
          maxLength={60}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          style={{ padding: "6px 8px", fontSize: 14, border: "1px solid #bbb", borderRadius: 6, background: "#fff", width: 240 }}
        />
      )}
      {statut === "accepte" ? (
        <span style={{ fontSize: 13, fontWeight: 600, color: "#DA2C25" }}>Accepté</span>
      ) : (
        <>
          <button type="button" disabled={enCours || !label.trim()} onClick={() => decider("accepte")} style={rond(true)}>
            Accepter
          </button>
          {statut === "refuse" ? (
            <span style={{ fontSize: 13, opacity: 0.7 }}>Refusé</span>
          ) : (
            <button type="button" disabled={enCours} onClick={() => decider("refuse")} style={rond(false)}>
              Refuser
            </button>
          )}
        </>
      )}
      {erreur && (
        <span className={formStyles.error} style={{ fontSize: 12 }}>
          {erreur}
        </span>
      )}
    </span>
  );
}
