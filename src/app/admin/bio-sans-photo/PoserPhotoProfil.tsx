"use client";

import { useState, useTransition } from "react";
import formStyles from "@/components/form.module.css";
import { poserPhotoProfil } from "./actions";

/**
 * Le rond de la photo et le bouton pour la choisir sur son ordinateur :
 * la photo part dès qu'elle est choisie et prend la place du rond gris.
 */
export default function PoserPhotoProfil({ profileId }: { profileId: string }) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const envoyer = (fichier: File) =>
    demarrer(async () => {
      const donnees = new FormData();
      donnees.set("profile_id", profileId);
      donnees.set("photo", fichier);
      const r = await poserPhotoProfil(donnees);
      if ("url" in r) {
        setPhoto(r.url);
        setErreur(null);
      } else setErreur(r.erreur);
    });

  return (
    <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo}
          alt=""
          style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover", display: "block", flex: "none" }}
        />
      ) : (
        <span style={{ display: "block", width: 64, height: 64, borderRadius: "50%", background: "#eee", flex: "none" }} />
      )}
      <span style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
        {photo ? (
          <strong>Photo posée</strong>
        ) : (
          <label style={{ cursor: enCours ? "default" : "pointer", textDecoration: "underline" }}>
            {enCours ? "Envoi…" : "Choisir la photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={enCours}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) envoyer(f);
              }}
              style={{ display: "none" }}
            />
          </label>
        )}
        {erreur && <span className={formStyles.error}>{erreur}</span>}
      </span>
    </span>
  );
}
