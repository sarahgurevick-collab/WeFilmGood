import type { CSSProperties } from "react";
import { AUTEUR, METIERS_ACCUEIL, PRODUCTEUR, TALENTS, type MetierAccueil } from "@/lib/metiers-accueil";
import galaxie from "./GalaxieAccueil.module.css";
import styles from "./ScenePro.module.css";

/*
 * Le côté « Pro » de l'orbite de l'accueil (17/12/2026, Sarah : « Au centre,
 * les auteurs. Gravitent autour les autres talents […]. Le producteur serait
 * sur la sphère n° 2, plus lointaine »). Mêmes cercles et mêmes vitesses que
 * le côté CinéFan. Des traits de lumière partent de l'auteur vers chacun.
 */

export const RAYON_TALENTS = 195;
export const RAYON_PRODUCTEUR = 300;
/** L'angle du premier rond de chaque cercle ; les portraits partent du même. */
export const DEPART_TALENTS = -Math.PI / 4;
export const DEPART_PRODUCTEUR = -Math.PI / 6;
const TAILLE = 80;
const SCENE = 700;
/** Durée d'un passage de lumière (vitesse « Rapide » choisie par Sarah). */
const PASSAGE_MS = 1180;

const pct = (v: number) => `${((v / SCENE) * 100).toFixed(3)}%`;
const couleurs = (m: MetierAccueil) => ({ "--couleur": m.couleur, "--encre": m.encre }) as CSSProperties;

function Icone({ trace }: { trace: string }) {
  return (
    <svg viewBox="0 0 24 24" className={styles.icone} aria-hidden="true">
      <path d={trace} />
    </svg>
  );
}

export default function ScenePro({
  eclaire,
  onChoix,
}: {
  /** Index dans METIERS_ACCUEIL. */
  eclaire: number;
  onChoix: (i: number) => void;
}) {
  const actif = METIERS_ACCUEIL[eclaire].id;

  const cercle = (metiers: MetierAccueil[], rayon: number, depart: number, anneau: string) => {
    const places = metiers.map((m, i) => ({ m, i, angle: depart + (i * 2 * Math.PI) / metiers.length }));
    return (
      <>
        <div className={`${galaxie.anneau} ${anneau} ${galaxie.decor} ${styles.rayons}`} aria-hidden="true">
          {places.map(({ m, i, angle }) => (
            <span
              key={m.id}
              className={`${styles.rayon} ${actif === m.id || actif === AUTEUR.id ? styles.fort : ""}`}
              style={
                {
                  width: pct(rayon),
                  transform: `rotate(${angle.toFixed(4)}rad)`,
                  "--passage": `${PASSAGE_MS}ms`,
                  "--decalage": `${-Math.round(PASSAGE_MS * ((i * 0.45 + 0.2) % 1))}ms`,
                } as CSSProperties
              }
            />
          ))}
        </div>
        <div className={`${galaxie.anneau} ${anneau}`}>
          {places.map(({ m, i, angle }) => (
            <div
              key={m.id}
              className={galaxie.place}
              style={{
                left: pct(SCENE / 2 + rayon * Math.cos(angle) - TAILLE / 2),
                top: pct(SCENE / 2 + rayon * Math.sin(angle) - TAILLE / 2),
                width: pct(TAILLE),
              }}
            >
              <div className={galaxie.droit}>
                <button
                  type="button"
                  className={`${styles.metier} ${galaxie.face}`}
                  style={{ ...couleurs(m), "--rang": i + 1 } as CSSProperties}
                  aria-pressed={actif === m.id}
                  data-metier={m.id}
                  onClick={() => onChoix(METIERS_ACCUEIL.indexOf(m))}
                >
                  <span className={styles.pastille}>
                    <Icone trace={m.icone} />
                  </span>
                  <span className={styles.nom}>{m.nom}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </>
    );
  };

  return (
    <>
      <svg className={`${galaxie.cercles} ${galaxie.decor}`} viewBox="0 0 700 700" aria-hidden="true">
        <circle cx="350" cy="350" r={RAYON_TALENTS} className={styles.cercleTalents} />
        <circle cx="350" cy="350" r={RAYON_PRODUCTEUR} className={styles.cercleProducteur} />
      </svg>
      {cercle(TALENTS, RAYON_TALENTS, DEPART_TALENTS, galaxie.anneauPersonnages)}
      {cercle([PRODUCTEUR], RAYON_PRODUCTEUR, DEPART_PRODUCTEUR, galaxie.anneauEquipe)}
      <button
        type="button"
        className={`${styles.auteur} ${galaxie.face}`}
        aria-pressed={actif === AUTEUR.id}
        onClick={() => onChoix(0)}
      >
        <Icone trace={AUTEUR.icone} />
        <span>{AUTEUR.nom}</span>
      </button>
    </>
  );
}
