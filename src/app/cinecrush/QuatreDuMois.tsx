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

export type Resultat = { id: string; titre: string; lien?: string; vignette?: string | null; votes: number };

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

/** Le mois fini : les étoiles se dévoilent ; à égalité, les premiers gagnent ensemble. */
export function ResultatsDuMois({ mois, resultats }: { mois: string; resultats: Resultat[] }) {
  const premier = Math.max(...resultats.map((r) => r.votes));
  return (
    <section className={styles.resultats}>
      <h2 className={styles.titre}>Le CinéCrush du mois</h2>
      <p className={styles.mois}>{mois}</p>
      <ul className={styles.quatre}>
        {resultats.map((r) => {
          const gagne = premier > 0 && r.votes === premier;
          return (
            <li key={r.id} className={`${styles.case} ${gagne ? styles.gagnant : ""}`}>
              <Entete {...r} />
              <EtoileSpark nombre={r.votes} taille={64} scintille={gagne} />
              <span className={styles.mot}>
                {gagne ? "CinéCrush du mois" : `${r.votes} vote${r.votes > 1 ? "s" : ""}`}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
