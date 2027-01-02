"use client";

import { useState, useTransition } from "react";
import formStyles from "@/components/form.module.css";
import { noterInvite } from "./actions";

/** Le bouton rond d'une ligne : plein tant que le producteur n'est pas invité. */
export default function NoterInvite({ id, inviteInitial }: { id: string; inviteInitial: boolean }) {
  const [invite, setInvite] = useState(inviteInitial);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const basculer = () =>
    demarrer(async () => {
      const r = await noterInvite(id, !invite);
      if ("ok" in r) {
        setInvite(!invite);
        setErreur(null);
      } else setErreur(r.erreur);
    });

  return (
    <span style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
      <button
        type="button"
        disabled={enCours}
        aria-pressed={invite}
        onClick={basculer}
        style={{
          padding: "6px 14px",
          fontSize: 13,
          borderRadius: 999,
          border: "1px solid #DA2C25",
          background: invite ? "none" : "#DA2C25",
          color: invite ? "#DA2C25" : "#fff",
          fontWeight: 600,
          cursor: enCours ? "default" : "pointer",
          whiteSpace: "nowrap",
        }}
      >
        {invite ? "Invité" : "Noter invité"}
      </button>
      {erreur && (
        <span className={formStyles.error} style={{ fontSize: 12 }}>
          {erreur}
        </span>
      )}
    </span>
  );
}
