"use client";

import { useEffect, useRef, useState } from "react";
import { CinqEtoiles } from "./Etoiles";
import formStyles from "./form.module.css";
import styles from "./RoueEtoiles.module.css";

const CRAN = 48; // la hauteur d'un cran, en pixels
const MAX = 5;
const borne = (n: number) => Math.max(0, Math.min(MAX, n));

/**
 * L'auteur note son analyse : une roue qu'on tourne de 1 à 5 étoiles, au
 * doigt, à la souris, à la molette ou avec les flèches, puis « Envoyer »
 * (14/12/2026, Sarah, d'après « Stars Scrolling Wheel » de 21st.dev). Elle
 * remplace le cercle, qui envoyait au premier clic. `actuelle` : la note
 * déjà donnée, qu'il peut changer ; sans note, les pages passent 5 (21/12,
 * Sarah : l'auteur content ne note pas). Le champ envoyé s'appelle « note ».
 */
export default function RoueEtoiles({ actuelle = null }: { actuelle?: number | null }) {
  const [position, setPosition] = useState(actuelle ?? 0);
  const [enMain, setEnMain] = useState(false);
  const [oubli, setOubli] = useState(false);
  const zone = useRef<HTMLDivElement | null>(null);
  const geste = useRef<{ y: number; depart: number; bouge: boolean } | null>(null);
  const note = Math.round(position);

  const aller = (n: number) => {
    setPosition(borne(Math.round(n)));
    setOubli(false);
  };

  // La molette tourne la roue ; arrivée au bout, elle rend la main à la page.
  useEffect(() => {
    const el = zone.current;
    if (!el) return;
    let cumul = 0;
    const molette = (e: WheelEvent) => {
      const courante = Number(el.getAttribute("aria-valuenow"));
      const sens = e.deltaY < 0 ? 1 : -1;
      if (borne(courante + sens) === courante) return;
      e.preventDefault();
      cumul += e.deltaY;
      if (Math.abs(cumul) < 40) return;
      cumul = 0;
      setPosition(borne(courante + sens));
      setOubli(false);
    };
    el.addEventListener("wheel", molette, { passive: false });
    return () => el.removeEventListener("wheel", molette);
  }, []);

  return (
    <div className={styles.bloc}>
      <input type="hidden" name="note" value={note || ""} />
      <div className={styles.ligne}>
        <div
          ref={zone}
          className={styles.roue}
          role="slider"
          tabIndex={0}
          aria-label="Note cette analyse"
          aria-valuemin={0}
          aria-valuemax={MAX}
          aria-valuenow={note}
          onKeyDown={(e) => {
            const sens = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
            if (!sens) return;
            e.preventDefault();
            aller(note + sens);
          }}
          onPointerDown={(e) => {
            geste.current = { y: e.clientY, depart: position, bouge: false };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const g = geste.current;
            if (!g) return;
            const d = e.clientY - g.y;
            if (!g.bouge && Math.abs(d) < 5) return;
            g.bouge = true;
            setEnMain(true);
            setPosition(borne(g.depart + d / CRAN));
          }}
          onPointerUp={(e) => {
            const g = geste.current;
            if (!g) return;
            geste.current = null;
            setEnMain(false);
            if (g.bouge) return aller(position);
            // Un simple clic : la ligne touchée vient au centre. Sur la ligne
            // du centre, l'étoile touchée donne la note.
            const r = e.currentTarget.getBoundingClientRect();
            const lignes = Math.round((e.clientY - r.top - r.height / 2) / CRAN);
            if (lignes) return aller(note - lignes);
            // Le chiffre puis cinq étoiles, centrés : 24 + 5 × 26 + 5 × 6 = 184 px.
            const etoile = Math.floor((e.clientX - (r.left + r.width / 2 - 92 + 27)) / 32) + 1;
            if (etoile >= 1 && etoile <= MAX) aller(etoile);
          }}
          onPointerCancel={() => {
            geste.current = null;
            setEnMain(false);
            aller(position);
          }}
        >
          <div className={styles.bande} />
          {[0, 1, 2, 3, 4, 5].map((n) => {
            const ecart = Math.abs(position - n);
            return (
              <div
                key={n}
                className={enMain ? styles.cran : `${styles.cran} ${styles.glisse}`}
                aria-hidden="true"
                style={{
                  transform: `translateY(${(position - n) * CRAN}px) scale(${Math.max(0.7, 1 - ecart * 0.12)})`,
                  opacity: ecart < 0.5 ? 1 : Math.max(0, 0.55 - (ecart - 0.5) * 0.25),
                }}
              >
                <b>{n || ""}</b>
                <CinqEtoiles n={n} taille={26} />
              </div>
            );
          })}
        </div>
        <div className={styles.fleches}>
          <button type="button" aria-label="Une étoile de plus" onClick={() => aller(note + 1)}>
            ↑
          </button>
          <button type="button" aria-label="Une étoile de moins" onClick={() => aller(note - 1)}>
            ↓
          </button>
        </div>
      </div>
      <button
        type="submit"
        className={formStyles.submit}
        onClick={(e) => {
          if (note) return;
          e.preventDefault();
          setOubli(true);
        }}
      >
        Envoyer
      </button>
      <p role="alert" className={styles.oubli}>
        {oubli && "Choisis d'abord une note."}
      </p>
    </div>
  );
}
