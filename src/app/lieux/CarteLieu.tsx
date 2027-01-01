import type { ReactNode } from "react";
import Link from "next/link";
import type { Lieu } from "@/lib/lieux";
import styles from "./lieux.module.css";

/** La carte d'un lieu : photo, badge, nom, ville, quelques mots, et ce qu'on peut en faire. */
export default function CarteLieu({ lieu, children }: { lieu: Lieu; children?: ReactNode }) {
  return (
    <li className={styles.carte}>
      <div className={styles.photo}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {lieu.photo && <img src={lieu.photo} alt="" loading="lazy" />}
        <span className={styles.badge} data-origine={lieu.origine}>
          {lieu.badge}
        </span>
      </div>
      <div className={styles.corps}>
        <h3>{lieu.nom}</h3>
        <p className={styles.ville}>
          {lieu.ville}
          {lieu.proposePar ? ` · ${lieu.proposePar}` : ""}
        </p>
        {lieu.description && <p className={styles.texte}>{lieu.description.length > 140 ? `${lieu.description.slice(0, 140)}…` : lieu.description}</p>}
        <div className={styles.actions}>
          {children}
          <Link href={`/lieux/${lieu.id}`} className={styles.lien}>
            Voir la fiche du lieu
          </Link>
        </div>
      </div>
    </li>
  );
}
