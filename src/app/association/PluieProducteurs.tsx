"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./PluieProducteurs.module.css";

/**
 * « Ils nous font confiance » en pluie, en bas de l'accueil (01/12/2026,
 * demande de Sarah, d'après le modèle « Portfolio hero » de 21st.dev).
 *
 * Deuxième essai, le même jour : Nicolas trouvait le tas désordonné. Les
 * noms tombent toujours un à un, de travers, mais chacun atterrit à sa place
 * et se redresse : à la fin, la liste est rangée en lignes, dans l'ordre
 * alphabétique. Les lignes du bas se remplissent en premier, comme un mur
 * qui monte.
 *
 * Premier essai (le tas en vrac, qu'on pouvait attraper à la souris, avec
 * matter-js) : étiquette git accueil-avant-pluie-rangee.
 *
 * Qui a demandé à son appareil de réduire les animations voit la liste
 * rangée tout de suite, sans chute.
 */

type Producteur = { nom: string; lien?: string };

const ECART = 22; // ms entre deux noms
const alea = (a: number, b: number) => a + Math.random() * (b - a);

export default function PluieProducteurs({ producteurs }: { producteurs: Producteur[] }) {
  const zoneRef = useRef<HTMLDivElement>(null);
  const [parti, setParti] = useState(false);

  /* La surprise : rien ne tombe avant que la section soit à l'écran. */
  useEffect(() => {
    const zone = zoneRef.current;
    if (!zone || parti) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          setParti(true);
          return;
        }
        const els = Array.from(zone.children) as HTMLElement[];
        /* Ordre de chute : les lignes du bas d'abord, au hasard dans chaque
           ligne. */
        const ordre = els
          .map((el) => ({ el, haut: el.offsetTop, tirage: Math.random() }))
          .sort((a, b) => b.haut - a.haut || a.tirage - b.tirage);
        ordre.forEach(({ el, haut }, i) => {
          const chute = haut + el.offsetHeight + 40 + alea(0, 80);
          const dx = alea(-140, 140);
          const angle = alea(-40, 40);
          el.animate(
            [
              {
                transform: `translate(${dx.toFixed(0)}px, ${(-chute).toFixed(0)}px) rotate(${angle.toFixed(1)}deg)`,
                easing: "cubic-bezier(0.45, 0, 0.9, 0.55)",
              },
              {
                transform: `translate(0, 0) rotate(${(angle * 0.12).toFixed(1)}deg)`,
                offset: 0.78,
                easing: "ease-out",
              },
              { transform: `translate(0, -6px) rotate(${(-angle * 0.05).toFixed(1)}deg)`, offset: 0.89, easing: "ease-in" },
              { transform: "none" },
            ],
            { duration: 520 + Math.sqrt(chute) * 16, delay: 150 + i * ECART, fill: "backwards" },
          );
        });
        setParti(true);
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(zone);
    return () => io.disconnect();
  }, [parti]);

  return (
    <div ref={zoneRef} className={`${styles.zone} ${parti ? "" : styles.attente}`}>
      {producteurs.map((p) =>
        p.lien ? (
          <a key={p.nom} href={p.lien} target="_blank" rel="noopener noreferrer nofollow" className={styles.nom}>
            {p.nom}
          </a>
        ) : (
          <span key={p.nom} className={styles.nom}>
            {p.nom}
          </span>
        ),
      )}
    </div>
  );
}
