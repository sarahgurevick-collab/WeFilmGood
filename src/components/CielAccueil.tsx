import styles from "./CielAccueil.module.css";

/**
 * Les étoiles de l'en-tête de l'accueil (17/12/2026, Sarah : « quelques
 * étoiles pour que cela soit moins austère, moins darkweb »). Blanches,
 * avec quelques-unes dorées et bleutées ; une sur quatre scintille.
 *
 * Les places sont en pourcentages : les étoiles restent rondes quelle que
 * soit la forme de l'écran. Elles viennent d'une suite fixe, pas de
 * Math.random : le serveur et le navigateur dessinent le même ciel.
 */
let x = 20261217;
const tirer = () => {
  x = (x * 1103515245 + 12345) % 2147483648;
  return x / 2147483648;
};
const TEINTES = ["#fff", "#fff", "#fff", "#ffe2a8", "#b9d4ff"];
const ETOILES = Array.from({ length: 120 }, (_, i) => ({
  cx: `${(tirer() * 100).toFixed(1)}%`,
  cy: `${(tirer() * 100).toFixed(1)}%`,
  // Une sur douze est plus grosse.
  r: (i % 12 === 0 ? 1.9 + tirer() * 0.7 : 0.6 + tirer() * 0.9).toFixed(2),
  o: (0.4 + tirer() * 0.5).toFixed(2),
  teinte: TEINTES[Math.floor(tirer() * TEINTES.length)],
  scintille: i % 4 === 0,
  delai: `-${(tirer() * 5).toFixed(1)}s`,
}));

export default function CielAccueil() {
  return (
    <svg className={styles.ciel} aria-hidden="true">
      {ETOILES.map((e, i) => (
        <circle
          key={i}
          cx={e.cx}
          cy={e.cy}
          r={e.r}
          fill={e.teinte}
          opacity={e.o}
          className={e.scintille ? styles.scintille : undefined}
          style={e.scintille ? { animationDelay: e.delai } : undefined}
        />
      ))}
    </svg>
  );
}
