import { CINECRUSH_MESSAGE_ATTENTE } from "@/lib/cinecrush-ouvert";
import styles from "./cinecrush.module.css";

/**
 * Le titre de la page de vote, au milieu, avec la présentation du CinéCrush
 * rangée derrière un « ? » (29/12/2026, Sarah : « Remets le texte dans le "?"
 * car il est trop moche ») — comme sur le tableau du mois.
 */
export default function TitreCinecrush() {
  return (
    <div className={styles.enTete}>
      <h1>CinéCrush</h1>
      <details className={styles.aide}>
        <summary aria-label="Qu'est-ce que le CinéCrush ?">?</summary>
        <div>
          {CINECRUSH_MESSAGE_ATTENTE.map((paragraphe) => (
            <p key={paragraphe}>{paragraphe}</p>
          ))}
        </div>
      </details>
    </div>
  );
}
