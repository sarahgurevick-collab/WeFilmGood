"use client";

import { useEffect, useState, useTransition } from "react";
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
  // La photo posée s'affiche dans la case, avec « Enregistré » dessus.
  const [apercu, setApercu] = useState<string | null>(null);
  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu); }, [apercu]);

  return (
    <>
      <label className={`${styles.autre} ${etat === "fait" ? styles.autreFaite : ""}`} aria-busy={enCours}>
        {apercu && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={apercu} alt="" className={styles.apercu} />
        )}
        {enCours ? (
          <span className={apercu ? styles.etat : undefined}>Enregistrement…</span>
        ) : etat === "fait" && apercu ? (
          <span className={styles.etat}>Enregistré</span>
        ) : (
          "+ Une autre photo"
        )}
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
            const local = URL.createObjectURL(f);
            const donnees = new FormData();
            donnees.set("photo", f);
            demarrer(async () => {
              try {
                const echec = await poserImageChoisie(projectId, donnees);
                if (echec) {
                  URL.revokeObjectURL(local);
                  setErreur(echec);
                } else {
                  setApercu(local);
                  setEtat("fait");
                }
              } catch {
                URL.revokeObjectURL(local);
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
