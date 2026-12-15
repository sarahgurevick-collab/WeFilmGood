"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { renommerAlbum } from "./actions";

/** Le nom du dossier, modifiable : il sert de légende sur le site (Sarah, 15/12/2026). */
export default function RenommerAlbum({ source, nom }: { source: string; nom: string }) {
  const router = useRouter();
  const [valeur, setValeur] = useState(nom);
  const [enCours, demarrer] = useTransition();
  const [echec, setEchec] = useState(false);
  const change = valeur.trim() !== "" && valeur.trim() !== nom;

  return (
    <form
      style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", margin: "24px 0 4px" }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!change) return;
        setEchec(false);
        demarrer(async () => {
          const r = await renommerAlbum(source, nom, valeur);
          if (r.ok && r.cle) router.replace(`/admin/photos?album=${encodeURIComponent(r.cle)}#photos`);
          else setEchec(true);
        });
      }}
    >
      <input
        value={valeur}
        onChange={(e) => setValeur(e.target.value)}
        maxLength={200}
        aria-label="Nom du dossier"
        style={{ flex: "1 1 280px", maxWidth: 520, fontSize: 20, fontWeight: 700, padding: "6px 10px", border: "1px solid #ccc", borderRadius: 8, background: "#fff", color: "inherit" }}
      />
      <button
        type="submit"
        disabled={!change || enCours}
        style={{ padding: "8px 18px", border: 0, borderRadius: 999, background: change ? "#da2c25" : "#ccc", color: "#fff", fontWeight: 700, cursor: change ? "pointer" : "default" }}
      >
        Renommer
      </button>
      {echec && <span style={{ color: "#da2c25" }}>Le nom n&apos;a pas été enregistré.</span>}
    </form>
  );
}
