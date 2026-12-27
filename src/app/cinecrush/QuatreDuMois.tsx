import Link from "next/link";
import EtoileSpark from "@/components/EtoileSpark";
import styles from "./vote.module.css";

export type CaseDuMois = {
  id: string;
  /** null : le projet n'est pas encore connu. */
  titre: string | null;
  lien?: string;
  vignette?: string | null;
  etat: "masque" | "encours" | "avenir";
};

const MOTS = { masque: "Votes masqués", encours: "Vote en cours", avenir: "Surprise" };

function Entete({ titre, lien, vignette }: { titre: string | null; lien?: string; vignette?: string | null }) {
  return (
    <>
      {vignette ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={vignette} alt="" className={styles.image} />
      ) : (
        <span className={styles.image} aria-hidden="true" />
      )}
      {titre && <b className={styles.nom}>{lien ? <Link href={lien}>{titre}</Link> : titre}</b>}
    </>
  );
}

/** Pendant le mois : les quatre projets côte à côte, sans aucun nombre. */
export function QuatreDuMois({ cases }: { cases: CaseDuMois[] }) {
  return (
    <ul className={styles.quatre}>
      {cases.map((c) => (
        <li key={c.id} className={`${styles.case} ${styles[c.etat]}`}>
          <Entete {...c} />
          {c.etat !== "avenir" && <EtoileSpark nombre={0} signe="?" taille={56} />}
          <span className={styles.mot}>{MOTS[c.etat]}</span>
        </li>
      ))}
    </ul>
  );
}
