"use client";

import { useState } from "react";
import styles from "./slate.module.css";

/**
 * « Partager ce palmarès » (27/12/2026, maquette de Sarah) : le lien de la
 * page se copie d'un geste, ou passe par le partage du téléphone. Qui le
 * reçoit sans compte voit le classement, pas les vidéos.
 */
export default function Partager({ chemin, titre }: { chemin: string; titre: string }) {
  const [copie, setCopie] = useState(false);
  return (
    <button
      type="button"
      className={styles.bouton}
      onClick={async () => {
        const url = window.location.origin + chemin;
        try {
          if (navigator.share) {
            await navigator.share({ title: titre, url });
            return;
          }
          await navigator.clipboard.writeText(url);
          setCopie(true);
          setTimeout(() => setCopie(false), 2500);
        } catch {
          // Partage annulé ou presse-papiers refusé : rien à dire.
        }
      }}
    >
      {copie ? "Lien copié" : "Partager ce palmarès"}
    </button>
  );
}
