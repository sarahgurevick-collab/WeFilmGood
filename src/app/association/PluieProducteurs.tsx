"use client";

import { useEffect, useRef, useState } from "react";
import Matter from "matter-js";
import styles from "./PluieProducteurs.module.css";

/**
 * « Les Producteurs qui nous font confiance » en pluie (01/12/2026, demande
 * de Sarah, d'après le modèle « Portfolio hero » de 21st.dev) : au moment où
 * la section arrive à l'écran, les noms tombent un à un et s'entassent.
 * Chaque nom garde son lien ; à la souris on peut les attraper et les lancer.
 *
 * Au doigt, on ne les attrape pas : le tas fait plusieurs écrans de haut sur
 * un téléphone, et un nom qui retiendrait le doigt empêcherait de faire
 * défiler la page.
 *
 * Qui a demandé à son appareil de réduire les animations retrouve la liste
 * en colonnes d'avant (classeListe).
 *
 * Retour en arrière : étiquette git association-avant-pluie.
 */

type Producteur = { nom: string; lien?: string };

/* Réglages mesurés par simulation avec les noms de la liste : à 120 pas par seconde
   les étiquettes ne se chevauchent pas (à 60, le tas s'écrase de 20 %), et
   le tas occupe environ 1,27 fois la surface des étiquettes. La zone est
   taillée un peu au-dessus pour qu'aucun nom ne dépasse en haut. */
const PAS = 1000 / 120;
const REMPLISSAGE = 1.42;
const ECART = 30; // ms entre deux noms
const alea = (a: number, b: number) => a + Math.random() * (b - a);

type Corps = Matter.Body & { el: HTMLElement; w: number; h: number };

export default function PluieProducteurs({
  producteurs,
  classeListe,
}: {
  producteurs: Producteur[];
  classeListe?: string;
}) {
  const zoneRef = useRef<HTMLDivElement>(null);
  const elRefs = useRef<(HTMLElement | null)[]>([]);
  const [reduit, setReduit] = useState(false);
  const [taille, setTaille] = useState({ w: 0, h: 0 });
  const [aLEcran, setALEcran] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const lire = () => setReduit(media.matches);
    lire();
    media.addEventListener("change", lire);
    return () => media.removeEventListener("change", lire);
  }, []);

  /* La hauteur de la zone se calcule sur la largeur disponible et la taille
     réelle des étiquettes. */
  useEffect(() => {
    const zone = zoneRef.current;
    if (!zone || reduit) return;
    const mesurer = () => {
      const w = Math.round(zone.clientWidth);
      if (!w) return;
      let aire = 0;
      for (const el of elRefs.current) if (el) aire += el.offsetWidth * el.offsetHeight;
      const h = Math.ceil((aire / w) * REMPLISSAGE) + 30;
      setTaille((t) => (Math.abs(t.w - w) > 8 || !t.h ? { w, h } : t));
    };
    mesurer();
    const ro = new ResizeObserver(mesurer);
    ro.observe(zone);
    return () => ro.disconnect();
  }, [reduit]);

  /* La surprise : rien ne tombe avant que la section soit à l'écran. */
  useEffect(() => {
    const zone = zoneRef.current;
    if (!zone || reduit || aLEcran) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setALEcran(true);
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(zone);
    return () => io.disconnect();
  }, [reduit, aLEcran]);

  useEffect(() => {
    const zone = zoneRef.current;
    if (!zone || reduit || !aLEcran || !taille.w) return;
    const { Engine, Bodies, Body, Composite, Constraint, Sleeping } = Matter;
    const W = taille.w;
    const H = taille.h;
    const M = 200; // épaisseur des murs

    const engine = Engine.create({ enableSleeping: true, positionIterations: 12, velocityIterations: 8 });
    engine.gravity.y = 2.1;
    Composite.add(engine.world, [
      Bodies.rectangle(W / 2, H - 2 + M / 2, W * 3, M, { isStatic: true, friction: 1 }),
      Bodies.rectangle(-M / 2, H / 2 - 600, M, H + 1600, { isStatic: true }),
      Bodies.rectangle(W + M / 2, H / 2 - 600, M, H + 1600, { isStatic: true }),
      Bodies.rectangle(W / 2, -1400 - M / 2, W * 3, M, { isStatic: true }),
    ]);

    const els = elRefs.current.filter(Boolean) as HTMLElement[];
    els.forEach((el) => (el.style.visibility = "hidden"));
    /* Ordre de chute tiré au sort : l'ordre alphabétique reste dans la page
       pour les lecteurs d'écran. */
    const corps: Corps[] = els
      .map((el) => {
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        const b = Bodies.rectangle(alea(w / 2 + 4, Math.max(w / 2 + 5, W - w / 2 - 4)), 0, w, h, {
          chamfer: { radius: Math.min(10, h / 2 - 1) },
          restitution: 0.04,
          friction: 0.9,
          frictionStatic: 1.4,
          frictionAir: 0.012,
          density: 0.006,
          sleepThreshold: 40,
        }) as Corps;
        b.el = el;
        b.w = w;
        b.h = h;
        return b;
      })
      .sort(() => Math.random() - 0.5);

    let raf = 0;
    let tourne = false;
    let dernier = 0;
    let reste = 0;
    let lances = 0;
    let prise: Matter.Constraint | null = null;
    const minuteries: number[] = [];

    const dessiner = () => {
      for (const b of corps) {
        if (b.isSleeping && b.el.dataset.pose === "1") continue;
        b.el.style.transform = `translate(${(b.position.x - b.w / 2).toFixed(1)}px,${(b.position.y - b.h / 2).toFixed(1)}px) rotate(${b.angle.toFixed(4)}rad)`;
        b.el.dataset.pose = b.isSleeping ? "1" : "0";
      }
    };
    const pas = (ts: number) => {
      if (!dernier) dernier = ts;
      reste += Math.min(50, ts - dernier);
      dernier = ts;
      while (reste >= PAS) {
        Engine.update(engine, PAS);
        reste -= PAS;
      }
      dessiner();
      if (lances === corps.length && !prise && corps.every((b) => b.isSleeping)) {
        tourne = false;
        dernier = 0;
        reste = 0;
        return;
      }
      raf = requestAnimationFrame(pas);
    };
    const reveiller = () => {
      if (!tourne) {
        tourne = true;
        dernier = 0;
        raf = requestAnimationFrame(pas);
      }
    };

    corps.forEach((b, i) =>
      minuteries.push(
        window.setTimeout(() => {
          Body.setPosition(b, { x: b.position.x, y: -50 - alea(0, 120) });
          Body.setAngle(b, alea(-0.7, 0.7));
          Composite.add(engine.world, b);
          Body.setVelocity(b, { x: alea(-1.2, 1.2), y: alea(3, 6) });
          Body.setAngularVelocity(b, alea(-0.04, 0.04));
          b.el.dataset.pose = "0";
          b.el.style.visibility = "visible";
          lances++;
          reveiller();
        }, 200 + i * ECART),
      ),
    );

    /* Attraper et lancer, à la souris seulement. Un nom qu'on vient de
       déplacer n'ouvre pas son lien. */
    const ici = (e: PointerEvent) => {
      const r = zone.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const defaire: (() => void)[] = [];
    corps.forEach((b) => {
      const el = b.el;
      let depart = { x: 0, y: 0 };
      let deplace = false;
      const appui = (e: PointerEvent) => {
        if (e.pointerType !== "mouse" || e.button !== 0) return;
        if (!engine.world.bodies.includes(b)) return;
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        const p = ici(e);
        depart = p;
        deplace = false;
        const dx = p.x - b.position.x;
        const dy = p.y - b.position.y;
        const c = Math.cos(-b.angle);
        const s = Math.sin(-b.angle);
        prise = Constraint.create({
          pointA: p,
          bodyB: b,
          pointB: { x: dx * c - dy * s, y: dx * s + dy * c },
          stiffness: 0.12,
          damping: 0.08,
          length: 0,
        });
        Composite.add(engine.world, prise);
        Sleeping.set(b, false);
        reveiller();
      };
      const glisse = (e: PointerEvent) => {
        if (!prise || prise.bodyB !== b) return;
        const p = ici(e);
        if (Math.hypot(p.x - depart.x, p.y - depart.y) > 5) {
          deplace = true;
          el.classList.add(styles.tenue);
        }
        prise.pointA = p;
        Sleeping.set(b, false);
      };
      const lache = () => {
        if (prise && prise.bodyB === b) {
          Composite.remove(engine.world, prise);
          prise = null;
          el.classList.remove(styles.tenue);
          corps.forEach((x) => engine.world.bodies.includes(x) && Sleeping.set(x, false));
          reveiller();
        }
      };
      const clic = (e: MouseEvent) => {
        if (deplace) {
          e.preventDefault();
          deplace = false;
        }
      };
      el.addEventListener("pointerdown", appui);
      el.addEventListener("pointermove", glisse);
      el.addEventListener("pointerup", lache);
      el.addEventListener("pointercancel", lache);
      el.addEventListener("click", clic);
      defaire.push(() => {
        el.removeEventListener("pointerdown", appui);
        el.removeEventListener("pointermove", glisse);
        el.removeEventListener("pointerup", lache);
        el.removeEventListener("pointercancel", lache);
        el.removeEventListener("click", clic);
      });
    });

    return () => {
      cancelAnimationFrame(raf);
      minuteries.forEach(clearTimeout);
      defaire.forEach((f) => f());
      Composite.clear(engine.world, false);
      Engine.clear(engine);
    };
  }, [reduit, aLEcran, taille]);

  if (reduit) {
    return (
      <ul className={classeListe ?? styles.liste}>
        {producteurs.map((p) => (
          <li key={p.nom}>
            {p.lien ? (
              <a href={p.lien} target="_blank" rel="noopener noreferrer nofollow">
                {p.nom}
              </a>
            ) : (
              p.nom
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div ref={zoneRef} className={styles.zone} style={taille.h ? { height: taille.h } : undefined}>
      {producteurs.map((p, i) =>
        p.lien ? (
          <a
            key={p.nom}
            ref={(el) => {
              elRefs.current[i] = el;
            }}
            href={p.lien}
            target="_blank"
            rel="noopener noreferrer nofollow"
            draggable={false}
            className={styles.nom}
          >
            {p.nom}
          </a>
        ) : (
          <span
            key={p.nom}
            ref={(el) => {
              elRefs.current[i] = el;
            }}
            className={styles.nom}
          >
            {p.nom}
          </span>
        ),
      )}
    </div>
  );
}
