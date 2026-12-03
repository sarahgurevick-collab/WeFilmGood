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

/**
 * La constellation des boutons du site (03/12/2026, Sarah : « quand on
 * clique, le mot sur le bouton disparaît et à la place il y a des étoiles
 * reliées »). Le mot s'efface, cinq étoiles s'allument l'une après l'autre,
 * un trait bleu les relie, puis le mot revient.
 * Le dessin est posé par-dessus le bouton, sans toucher à son contenu.
 */
const POINTS: [number, number][] = [
  [0.14, 0.7],
  [0.32, 0.3],
  [0.52, 0.66],
  [0.72, 0.28],
  [0.87, 0.7],
];
const DUREE_CONSTELLATION = 1100;

export function constellation(bouton: HTMLElement) {
  if (reduit() || bouton.dataset.constellation) return;
  const r = bouton.getBoundingClientRect();
  if (r.width < 60 || r.height < 24) return;
  bouton.dataset.constellation = "1";
  const couleurAvant = bouton.style.color;
  bouton.style.color = "transparent";

  // La couleur du trait est celle du contour du bouton (dorée ou bleue).
  const couleur = getComputedStyle(bouton).getPropertyValue("--constellation").trim() || "#4aa8ff";
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
  Object.assign(svg.style, {
    position: "fixed",
    zIndex: "9999",
    pointerEvents: "none",
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
    overflow: "visible",
  });
  const pts = POINTS.map(([x, y]) => [x * r.width, y * r.height] as const);
  const pas = (DUREE_CONSTELLATION * 0.5) / pts.length;

  pts.slice(1).forEach(([x, y], i) => {
    const [x0, y0] = pts[i];
    const trait = document.createElementNS(NS, "line");
    trait.setAttribute("x1", String(x0));
    trait.setAttribute("y1", String(y0));
    trait.setAttribute("x2", String(x));
    trait.setAttribute("y2", String(y));
    trait.setAttribute("stroke", couleur);
    trait.setAttribute("stroke-width", "1.6");
    trait.setAttribute("stroke-linecap", "round");
    const longueur = Math.hypot(x - x0, y - y0);
    trait.style.strokeDasharray = String(longueur);
    trait.style.strokeDashoffset = String(longueur);
    svg.appendChild(trait);
    trait.animate([{ strokeDashoffset: longueur }, { strokeDashoffset: 0 }], {
      duration: pas,
      delay: pas * (i + 0.5),
      easing: "ease-out",
      fill: "forwards",
    });
  });
  pts.forEach(([x, y], i) => {
    const etoile = document.createElementNS(NS, "circle");
    etoile.setAttribute("cx", String(x));
    etoile.setAttribute("cy", String(y));
    etoile.setAttribute("r", "3.2");
    etoile.setAttribute("fill", "#ffffff");
    etoile.style.filter = `drop-shadow(0 0 4px ${couleur})`;
    etoile.style.transformBox = "fill-box";
    etoile.style.transformOrigin = "center";
    etoile.style.opacity = "0";
    svg.appendChild(etoile);
    etoile.animate(
      [
        { opacity: 0, transform: "scale(0)" },
        { opacity: 1, transform: "scale(1.7)", offset: 0.6 },
        { opacity: 1, transform: "scale(1)" },
      ],
      { duration: 260, delay: pas * i, easing: "ease-out", fill: "forwards" },
    );
  });
  document.body.appendChild(svg);
  svg.animate([{ opacity: 1 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], {
    duration: DUREE_CONSTELLATION,
    fill: "forwards",
  });
  // Le dessin suit le bouton s'il bouge (un message d'erreur qui apparaît
  // au-dessus, la page qui défile).
  let suivi = 0;
  const suivre = () => {
    // Le bouton a quitté la page (un lien qui mène ailleurs) : le dessin
    // part avec lui, au lieu de se retrouver en haut à gauche de la page
    // suivante (03/12, Sarah, « Rejoins-nous »).
    if (!bouton.isConnected) {
      svg.remove();
      return;
    }
    const b = bouton.getBoundingClientRect();
    svg.style.left = `${b.left}px`;
    svg.style.top = `${b.top}px`;
    suivi = requestAnimationFrame(suivre);
  };
  suivi = requestAnimationFrame(suivre);
  setTimeout(() => {
    cancelAnimationFrame(suivi);
    svg.remove();
    bouton.style.color = couleurAvant;
    delete bouton.dataset.constellation;
  }, DUREE_CONSTELLATION);
}
