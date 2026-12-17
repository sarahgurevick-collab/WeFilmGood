"use client";

import { useState, useTransition } from "react";
import { poserImageChoisie } from "./actions";
import styles from "./photos.module.css";

/**
 * Quand aucune photo proposée ne convient : on choisit un fichier sur son
 * ordinateur (par exemple trouvé sur Pexels), il est posé aussitôt comme
 * image de présentation, recadré en 16/9 au centre.
 */
export default function UneAutrePhoto({ projectId, titre }: { projectId: string; titre: string }) {
  const [etat, setEtat] = useState<"attente" | "fait">("attente");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  return (
    <>
      <label className={`${styles.autre} ${etat === "fait" ? styles.autreFaite : ""}`} aria-busy={enCours}>
        {enCours ? "Enregistrement…" : etat === "fait" ? "Enregistré · en choisir une autre" : "+ Une autre photo"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          className={styles.fichierCache}
          disabled={enCours}
          aria-label={`Choisir une autre photo pour ${titre}`}
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            const champ = e.currentTarget;
            if (!f) return;
            setErreur(null);
            const donnees = new FormData();
            donnees.set("photo", f);
            demarrer(async () => {
              try {
                const echec = await poserImageChoisie(projectId, donnees);
                if (echec) setErreur(echec);
                else setEtat("fait");
              } catch {
                setErreur("L'image n'a pas pu être enregistrée (trop lourde ?). Réessaie avec une autre.");
              }
              champ.value = "";
            });
          }}
        />
      </label>
      {erreur && (
        <p role="alert" className={styles.erreur}>
          {erreur}
        </p>
      )}
    </>
  );
}
