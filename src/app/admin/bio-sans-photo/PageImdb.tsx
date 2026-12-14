"use client";

import { useState, useTransition } from "react";
import formStyles from "@/components/form.module.css";
import { enregistrerPageImdb } from "./actions";

/**
 * La page IMDb du talent, trouvée en même temps que sa photo (14/12/2026,
 * Sarah : « pouvoir rajouter le lien imdb, puisque je le trouve avec la
 * photo »). Elle s'enregistre toute seule dès que le lien est collé, ou en
 * sortant du champ. Une ligne vidée retire le lien.
 */
export default function PageImdb({ profileId, depart }: { profileId: string; depart: string }) {
  const [valeur, setValeur] = useState(depart);
  const [enregistree, setEnregistree] = useState(depart);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const envoyer = (v: string) => {
    if (enCours || v.trim() === enregistree) return;
    demarrer(async () => {
      const r = await enregistrerPageImdb(profileId, v);
      if ("erreur" in r) return setErreur(r.erreur);
      setErreur(null);
      setValeur(r.url);
      setEnregistree(r.url);
    });
  };

  return (
    <label style={{ display: "block", marginTop: 10, fontSize: 12 }}>
      Page IMDb
      <input
        type="text"
        inputMode="url"
        placeholder="https://"
        value={valeur}
        onChange={(e) => {
          setValeur(e.target.value);
          setErreur(null);
        }}
        onPaste={(e) => {
          const colle = e.clipboardData.getData("text").trim();
          if (!/imdb\.com/i.test(colle)) return;
          e.preventDefault();
          setValeur(colle);
          envoyer(colle);
        }}
        onBlur={(e) => envoyer(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") envoyer(e.currentTarget.value);
        }}
        style={{
          display: "block",
          width: "100%",
          boxSizing: "border-box",
          marginTop: 4,
          padding: "6px 10px",
          border: "1px solid #ccc",
          borderRadius: 8,
          font: "inherit",
        }}
      />
      {enCours ? (
        <span>Enregistrement…</span>
      ) : (
        enregistree && valeur === enregistree && <strong style={{ color: "#1a7f37" }}>✓ Enregistré</strong>
      )}
      {erreur && <span className={formStyles.error}>{erreur}</span>}
    </label>
  );
}
