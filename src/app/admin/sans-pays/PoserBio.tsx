"use client";

import { useState, useTransition } from "react";
import { poserBio } from "./actions";

/**
 * La bio d'un talent : si elle est déjà écrite, on la montre telle quelle
 * (sans champ modifiable). Si elle manque, on peut la remplir.
 */
export default function PoserBio({ profileId, bioConnue }: { profileId: string; bioConnue: string | null }) {
  const [bio, setBio] = useState("");
  const [fait, setFait] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  if (bioConnue) {
    return <div style={{ fontSize: 13, whiteSpace: "pre-wrap", opacity: 0.8 }}>{bioConnue}</div>;
  }

  const enregistrer = () =>
    demarrer(async () => {
      const r = await poserBio(profileId, bio);
      if ("ok" in r) {
        setFait(true);
        setErreur(null);
      } else setErreur(r.erreur);
    });

  const champ = { padding: "6px 8px", fontSize: 13, border: "1px solid #bbb", borderRadius: 6, background: "#fff" };
  return (
    <span style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "flex-start" }}>
      <textarea
        aria-label="Bio"
        placeholder="Bio"
        rows={3}
        value={bio}
        disabled={fait}
        onChange={(e) => setBio(e.target.value)}
        style={{ ...champ, width: 260, resize: "vertical" }}
      />
      <button
        type="button"
        disabled={enCours || !bio.trim() || fait}
        onClick={enregistrer}
        style={{
          padding: "6px 14px",
          fontSize: 13,
          borderRadius: 999,
          border: "1px solid #DA2C25",
          background: fait ? "none" : "#DA2C25",
          color: fait ? "#DA2C25" : "#fff",
          fontWeight: 600,
          cursor: enCours || !bio.trim() || fait ? "default" : "pointer",
          opacity: !bio.trim() && !fait ? 0.45 : 1,
        }}
      >
        {fait ? "Enregistré" : "Enregistrer"}
      </button>
      {erreur && <span style={{ fontSize: 12, color: "#DA2C25" }}>{erreur}</span>}
    </span>
  );
}
