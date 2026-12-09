"use client";

import { useState, useTransition } from "react";
import formStyles from "@/components/form.module.css";
import { PAYS } from "@/lib/pays";
import { poserVillePays } from "./actions";

/** Ville + pays d'une ligne, et le bouton qui les enregistre. */
export default function PoserPays({ profileId, villeConnue }: { profileId: string; villeConnue: string | null }) {
  const [ville, setVille] = useState(villeConnue ?? "");
  const [pays, setPays] = useState("");
  const [fait, setFait] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const enregistrer = () =>
    demarrer(async () => {
      const r = await poserVillePays(profileId, ville, pays);
      if ("ok" in r) {
        setFait(true);
        setErreur(null);
      } else setErreur(r.erreur);
    });

  const champ = { padding: "6px 8px", fontSize: 13, border: "1px solid #bbb", borderRadius: 6, background: "#fff" };
  return (
    <span style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
      <input
        type="text"
        aria-label="Ville"
        placeholder="Ville"
        value={ville}
        onChange={(e) => { setVille(e.target.value); setFait(false); }}
        style={{ ...champ, width: 130 }}
      />
      <select
        aria-label="Pays"
        value={pays}
        onChange={(e) => { setPays(e.target.value); setFait(false); }}
        style={{ ...champ, width: 150 }}
      >
        <option value="">Pays</option>
        {PAYS.map((p) => (
          <option key={p.code} value={p.code}>
            {p.nom}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={enCours || !pays || fait}
        onClick={enregistrer}
        style={{
          padding: "6px 14px",
          fontSize: 13,
          borderRadius: 999,
          border: "1px solid #DA2C25",
          background: fait ? "none" : "#DA2C25",
          color: fait ? "#DA2C25" : "#fff",
          fontWeight: 600,
          cursor: enCours || !pays || fait ? "default" : "pointer",
          opacity: !pays && !fait ? 0.45 : 1,
        }}
      >
        {fait ? "Enregistré" : "Enregistrer"}
      </button>
      {erreur && <span className={formStyles.error} style={{ fontSize: 12 }}>{erreur}</span>}
    </span>
  );
}
