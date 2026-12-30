"use client";

import { useState } from "react";
import formStyles from "@/components/form.module.css";
import styles from "./partage-controle.module.css";

/**
 * Le lien se copie d'un geste : un auteur qui démarche un producteur est
 * en train d'écrire un email, pas de naviguer dans ses réglages.
 */
export default function PartageProjet({
  url,
  clair = false,
}: {
  url: string;
  /** Le bouton blanc au liseré gris, avec l'icône des deux feuilles (30/12/2026, capture de Sarah, pour le profil). */
  clair?: boolean;
}) {
  const [copie, setCopie] = useState(false);

  return (
    <div className={styles.bloc}>
      <input className={styles.champ} value={url} readOnly onFocus={(e) => e.target.select()} />
      <button
        type="button"
        className={clair ? styles.copierClair : formStyles.submit}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopie(true);
            setTimeout(() => setCopie(false), 2500);
          } catch {
            // Presse-papiers refusé par le navigateur : le champ reste
            // sélectionnable à la main.
          }
        }}
      >
        {clair && (
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
            <rect x="8" y="8" width="12" height="13" rx="1.5" />
            <path d="M16 8V4.5A1.5 1.5 0 0 0 14.5 3h-9A1.5 1.5 0 0 0 4 4.5v11A1.5 1.5 0 0 0 5.5 17H8" />
          </svg>
        )}
        {copie ? "Lien copié" : "Copier le lien"}
      </button>
    </div>
  );
}
