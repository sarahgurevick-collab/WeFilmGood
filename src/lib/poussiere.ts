/**
 * La poussière d'étoiles des boutons « nébuleuse » (02 et 03/12/2026, Sarah).
 * Des grains de toutes tailles, quelques rayons, un éclair au centre.
 */
const COULEURS = ["#22d3ee", "#a855f7", "#fbbf24", "#f472b6", "#ffffff"];

const reduit = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function pose(el: HTMLElement, x: number, y: number) {
  Object.assign(el.style, { position: "fixed", zIndex: "9999", pointerEvents: "none", left: `${x}px`, top: `${y}px` });
  document.body.appendChild(el);
}

/** La gerbe : des grains de toutes tailles, quelques rayons, un éclair au centre. */
export function poussiere(x: number, y: number, nombre = 56, portee = 1) {
  if (reduit()) return;
  for (let i = 0; i < nombre; i++) {
    const p = document.createElement("span");
    const angle = Math.random() * Math.PI * 2;
    const distance = (40 + Math.random() * 170) * portee;
    const taille = 3 + Math.random() * Math.random() * 12;
    const couleur = COULEURS[Math.floor(Math.random() * COULEURS.length)];
    const duree = 700 + Math.random() * 700;
    Object.assign(p.style, {
      borderRadius: "50%",
      width: `${taille}px`,
      height: `${taille}px`,
      margin: `${-taille / 2}px 0 0 ${-taille / 2}px`,
      background: couleur,
      boxShadow: `0 0 ${6 + taille}px ${couleur}`,
    });
    pose(p, x, y);
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;
    p.animate(
      [
        { opacity: 1, transform: "translate(0, 0) scale(1)" },
        { opacity: 1, transform: `translate(${dx * 0.8}px, ${dy * 0.8}px) scale(0.9)`, offset: 0.55 },
        // Les grains retombent un peu en s'éteignant.
        { opacity: 0, transform: `translate(${dx}px, ${dy + 22 * portee}px) scale(0.1)` },
      ],
      { duration: duree, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "forwards" },
    );
    setTimeout(() => p.remove(), duree + 50);
  }
  if (portee < 1) return;
  // Les rayons.
  for (let i = 0; i < 12; i++) {
    const r = document.createElement("span");
    const angle = (i / 12) * 360 + Math.random() * 20;
    const longueur = 60 + Math.random() * 90;
    const couleur = COULEURS[i % COULEURS.length];
    Object.assign(r.style, {
      width: `${longueur}px`,
      height: "2px",
      marginTop: "-1px",
      borderRadius: "2px",
      background: `linear-gradient(90deg, ${couleur}, transparent)`,
      transformOrigin: "0 50%",
    });
    pose(r, x, y);
    r.animate(
      [
        { opacity: 0.9, transform: `rotate(${angle}deg) translateX(6px) scaleX(0.1)` },
        { opacity: 0, transform: `rotate(${angle}deg) translateX(50px) scaleX(1)` },
      ],
      { duration: 600, easing: "ease-out", fill: "forwards" },
    );
    setTimeout(() => r.remove(), 650);
  }
  // L'éclair.
  const e = document.createElement("span");
  Object.assign(e.style, {
    width: "120px",
    height: "120px",
    margin: "-60px 0 0 -60px",
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(255,255,255,0.95), rgba(34,211,238,0.5) 35%, transparent 70%)",
  });
  pose(e, x, y);
  e.animate([{ opacity: 1, transform: "scale(0.2)" }, { opacity: 0, transform: "scale(1.5)" }], {
    duration: 500,
    easing: "ease-out",
    fill: "forwards",
  });
  setTimeout(() => e.remove(), 550);
}
