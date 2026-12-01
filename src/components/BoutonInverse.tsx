import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./BoutonInverse.module.css";

/**
 * Le bouton de l'accueil (essai du 01/12/2026, Sarah : « on ne voit pas les
 * boutons », « l'inverse de ceux du site »). Le bouton du site est vide, bordé
 * de rouge, et se remplit au survol ; celui-ci est plein au repos et se vide
 * au survol. La flèche qui suivait la souris (modèle « Get Started Button »)
 * a été retirée le jour même (Sarah : « Sans la flèche »).
 * Retour : étiquette git accueil-avant-boutons-inverses.
 */
export default function BoutonInverse({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={styles.bouton}>
      {children}
    </Link>
  );
}
