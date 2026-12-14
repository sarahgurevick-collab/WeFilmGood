"use client";

import { useState, useTransition } from "react";
import formStyles from "@/components/form.module.css";
import { enregistrerLien, retirerLien } from "./actions";
import type { Lien } from "./liens";

/**
 * La page IMDb ou le site du talent, trouvés en même temps que sa photo
 * (14/12/2026, Sarah : « pouvoir rajouter le lien imdb, puisque je le trouve
 * avec la photo », puis « laisser la possibilité de mettre autre chose »).
 * Le lien s'enregistre tout seul dès qu'il est collé, ou en sortant du
 * champ ; le champ se vide alors, prêt pour un second lien.
 */
export default function LiensTalent({ profileId, depart }: { profileId: string; depart: Lien[] }) {
  const [liens, setLiens] = useState(depart);
  const [valeur, setValeur] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const suivre = (action: () => Promise<{ liens: Lien[] } | { erreur: string }>, ajout: boolean) =>
    demarrer(async () => {
      const r = await action();
      if ("erreur" in r) return setErreur(r.erreur);
      setErreur(null);
      setLiens(r.liens);
      if (ajout) setValeur("");
    });

  const envoyer = (v: string) => {
    if (enCours || !v.trim()) return;
    suivre(() => enregistrerLien(profileId, v), true);
  };

  return (
    <div style={{ marginTop: 10, fontSize: 12 }}>
      <label style={{ display: "block" }}>
        Page IMDb ou site internet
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
            if (valeur || !/^https?:\/\/\S+$/i.test(colle)) return;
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
      </label>
      {enCours && <span>Enregistrement…</span>}
      {erreur && <span className={formStyles.error}>{erreur}</span>}
      {liens.map((l) => (
        <div key={l.url} style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
          <strong style={{ color: "#1a7f37" }}>✓</strong>
          <a href={l.url} target="_blank" rel="noopener noreferrer" title={l.url} style={{ textDecoration: "underline" }}>
            {l.nom}
          </a>
          <button
            type="button"
            aria-label={`Retirer : ${l.nom}`}
            title="Retirer"
            disabled={enCours}
            onClick={() => suivre(() => retirerLien(profileId, l.url), false)}
            style={{ border: 0, background: "none", cursor: "pointer", fontSize: 15, lineHeight: 1, padding: "2px 4px" }}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
