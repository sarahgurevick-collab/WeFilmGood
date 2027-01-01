import styles from "./CurseurPersonnage.module.css";

/** Le curseur d'une fiche personnage : cinq traits, ceux remplis en vert, et « 4 / 5 ». */
export default function CurseurPersonnage({ niveau, clair = false }: { niveau: number; clair?: boolean }) {
  return (
    <span className={`${styles.curseur} ${clair ? styles.clair : ""}`} role="img" aria-label={`Fiche détaillée : ${niveau} sur 5`} title={`Fiche détaillée : ${niveau} sur 5`}>
      {[1, 2, 3, 4, 5].map((k) => (
        <span key={k} className={k <= niveau ? styles.plein : styles.vide} />
      ))}
      <span className={styles.chiffre}>{niveau} / 5</span>
    </span>
  );
}
