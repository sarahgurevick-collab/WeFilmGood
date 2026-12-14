import Etoiles from "@/components/Etoiles";
import { NOTES_SATISFACTION, noteSatisfaction } from "@/lib/satisfaction";
import styles from "./recap.module.css";

/**
 * Combien d'auteurs ont donné chaque note pour les fiches d'un lecteur
 * (04/11/2026, Sarah, d'après une capture en barres) : une barre par
 * note, le nombre au-dessus, l'étoile dessous ; les fiches sans réponse à
 * part. De une à cinq étoiles depuis le 14/12.
 */
export default function RecapSatisfaction({ notes }: { notes: (number | null | undefined)[] }) {
  const comptes = NOTES_SATISFACTION.map((note) => notes.filter((n) => n === note).length);
  const sansNote = notes.filter((n) => !noteSatisfaction(n)).length;
  const max = Math.max(1, ...comptes);
  const total = comptes.reduce((a, b) => a + b, 0);

  return (
    <figure className={styles.recap}>
      <div className={styles.barres} role="list" aria-label="Satisfaction des auteurs">
        {NOTES_SATISFACTION.map((note, i) => (
          <div
            key={note}
            className={styles.colonne}
            role="listitem"
            aria-label={`${note} sur 5 : ${comptes[i]} fiche${comptes[i] > 1 ? "s" : ""}`}
            title={`${comptes[i]} fiche${comptes[i] > 1 ? "s" : ""}${total ? ` (${Math.round((comptes[i] / total) * 100)} %)` : ""}`}
          >
            <span className={styles.nombre}>{comptes[i]}</span>
            <span
              className={styles.barre}
              style={{ background: "#f2c230", height: `${Math.max(comptes[i] ? 4 : 0, (comptes[i] / max) * 100)}%` }}
            />
            <span className={styles.emoji} aria-hidden="true">
              <Etoiles note={note} courte taille={18} />
            </span>
          </div>
        ))}
      </div>
      <figcaption className={styles.legende}>
        {total} fiche{total > 1 ? "s" : ""} notée{total > 1 ? "s" : ""} par l&apos;auteur · {sansNote} sans réponse
      </figcaption>
    </figure>
  );
}
