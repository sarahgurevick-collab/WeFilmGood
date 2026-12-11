"use client";

import { useRef, useState } from "react";
import { prendreSoleilAvecAvoir } from "./actions";
import styles from "./boite.module.css";

/**
 * La boîte à soleils (11/12/2026, Sarah : « le dessin pourrait être différent
 * des boutons et des onglets, comme une boîte à soleil ? ») : un bocal au
 * trait jaune où l'on voit les soleils du pack, et le bouton « Je cagnotte
 * 1 soleil » en jaune dessous. Au clic, un soleil tombe dans le bocal, puis
 * l'échange part (3,50 € de l'avoir contre 1 soleil).
 */
const RAYONS = [0, 45, 90, 135, 180, 225, 270, 315];

function Soleil({ x, y, r = 3.4 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} className={styles.disque} />
      {RAYONS.map((a) => (
        <line key={a} x1={0} y1={-(r + 1.4)} x2={0} y2={-(r + 3.4)} transform={`rotate(${a})`} className={styles.rayon} />
      ))}
    </g>
  );
}

export default function BoiteASoleils({ nombre, peutCagnotter }: { nombre: number; peutCagnotter: boolean }) {
  const formulaire = useRef<HTMLFormElement>(null);
  const [tombe, setTombe] = useState(false);
  // Au plus douze soleils dessinés : au-delà, le bocal est plein.
  const dessines = Math.min(nombre, 12);

  return (
    <div className={styles.boite}>
      <svg className={styles.bocal} viewBox="0 0 120 150" role="img" aria-label={`${nombre} soleil${nombre > 1 ? "s" : ""} dans la boîte`}>
        {tombe && (
          <g className={styles.tombe}>
            <Soleil x={60} y={0} r={4.2} />
          </g>
        )}
        <rect x={36} y={10} width={48} height={13} rx={4} className={styles.trait} />
        <line x1={50} y1={16.5} x2={70} y2={16.5} className={styles.fente} />
        <path
          d="M40 23 L40 30 Q28 34 28 46 L28 124 Q28 140 44 140 L76 140 Q92 140 92 124 L92 46 Q92 34 80 30 L80 23"
          className={styles.trait}
        />
        {Array.from({ length: dessines }, (_, i) => (
          <Soleil key={i} x={37.5 + (i % 4) * 15} y={128 - Math.floor(i / 4) * 15} r={3} />
        ))}
      </svg>
      {peutCagnotter && (
        <form ref={formulaire} action={prendreSoleilAvecAvoir}>
          <button
            type="submit"
            className={styles.bouton}
            disabled={tombe}
            onClick={(e) => {
              if (tombe) return;
              // Le soleil tombe d'abord, l'échange part ensuite.
              e.preventDefault();
              setTombe(true);
              setTimeout(() => formulaire.current?.requestSubmit(), 750);
            }}
          >
            Je cagnotte 1 soleil
          </button>
        </form>
      )}
    </div>
  );
}
