import { NOTES_SATISFACTION, noteSatisfaction } from "@/lib/satisfaction";
import styles from "./Etoiles.module.css";

const DESSIN = "M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.4l-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z";

/** Cinq étoiles, dont `n` pleines. Purement décoratif : le texte est à côté. */
export function CinqEtoiles({ n, taille }: { n: number; taille: number }) {
  return NOTES_SATISFACTION.map((i) => (
    <svg
      key={i}
      className={i <= n ? styles.pleine : styles.vide}
      viewBox="0 0 24 24"
      width={taille}
      height={taille}
      aria-hidden="true"
    >
      <path d={DESSIN} />
    </svg>
  ));
}

/**
 * La note d'un auteur, telle qu'on la lit : cinq étoiles (14/12/2026, Sarah).
 * `courte` : le chiffre et une seule étoile, là où la place manque.
 * Sans note : un tiret.
 */
export default function Etoiles({
  note,
  taille = 16,
  courte = false,
}: {
  note: number | null | undefined;
  taille?: number;
  courte?: boolean;
}) {
  const n = noteSatisfaction(note);
  if (!n) return <>—</>;
  return (
    <span className={styles.etoiles} role="img" aria-label={`${n} sur 5`} title={`${n} sur 5`}>
      {courte ? (
        <>
          {n}
          <svg className={styles.pleine} viewBox="0 0 24 24" width={taille} height={taille} aria-hidden="true">
            <path d={DESSIN} />
          </svg>
        </>
      ) : (
        <CinqEtoiles n={n} taille={taille} />
      )}
    </span>
  );
}
