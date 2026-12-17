/**
 * Le courant électrique des métiers de l'accueil (17/12/2026, Sarah : « un
 * côté électrique un peu foufou, qui dynamise beaucoup »). Des décharges
 * sautent d'un bouton à l'autre le long des fils ; chaque bouton touché
 * s'électrise sur tout son contour, avec quelques étincelles. D'après
 * « Pulse Beams » (21st.dev), redessiné ici sur une toile posée au-dessus
 * des boutons.
 */
type XY = [number, number];
/** Un bouton en forme de gélule : son centre, sa largeur, sa hauteur. */
export type Gelule = { x: number; y: number; w: number; h: number };
type Decharge = { b: number; depart: XY; arrivee: XY; t: number; duree: number };
type Contour = { i: number; u: number; t: number; duree: number; sens: 1 | -1 };
type Etincelle = { x: number; y: number; angle: number; longueur: number; t: number };

/** La place laissée autour des boutons pour la lueur et les étincelles. */
export const MARGE = 28;
// De la queue (violette, éteinte) à la tête (blanche).
const TEINTES: [number, string][] = [
  [0, "rgba(174, 72, 255, 0)"],
  [0.25, "rgba(138, 70, 250, 0.6)"],
  [0.5, "#6344f5"],
  [0.78, "#18ccfc"],
  [1, "#ffffff"],
];
const PAS = 14;
const alea = (a: number, b: number) => a + Math.random() * (b - a);

/** Un point du contour de la gélule ; `u` fait le tour de 0 à 1. */
function surLeContour(p: Gelule, u: number): XY {
  const r = p.h / 2;
  const droit = p.w - p.h;
  const arc = Math.PI * r;
  let s = (((u % 1) + 1) % 1) * 2 * (droit + arc);
  if (s < droit) return [p.x - droit / 2 + s, p.y - r];
  s -= droit;
  if (s < arc) {
    const a = -Math.PI / 2 + s / r;
    return [p.x + droit / 2 + r * Math.cos(a), p.y + r * Math.sin(a)];
  }
  s -= arc;
  if (s < droit) return [p.x + droit / 2 - s, p.y + r];
  const a = Math.PI / 2 + (s - droit) / r;
  return [p.x - droit / 2 + r * Math.cos(a), p.y + r * Math.sin(a)];
}

/** Où le contour est le plus près d'un point. */
function auPlusPres(p: Gelule, [x, y]: XY): number {
  let mieux = 0;
  let ecart = Infinity;
  for (let k = 0; k < 48; k++) {
    const [cx, cy] = surLeContour(p, k / 48);
    const d = (cx - x) ** 2 + (cy - y) ** 2;
    if (d < ecart) {
      ecart = d;
      mieux = k / 48;
    }
  }
  return mieux;
}

/** Où le fil de `a` vers `b` sort du bouton `a`. */
function sortie(a: Gelule, b: Gelule): XY {
  let k = 0;
  for (let i = 0; i <= 40; i++) {
    k = i / 40;
    const dx = Math.max(0, Math.abs(b.x - a.x) * k - (a.w - a.h) / 2);
    if (Math.hypot(dx, (b.y - a.y) * k) >= a.h / 2) break;
  }
  return [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k];
}

export class Courant {
  private boutons: Gelule[] = [];
  private bouts: [XY, XY][] = [];
  private decharges: Decharge[] = [];
  private contours: Contour[] = [];
  private etincelles: Etincelle[] = [];
  private prochaine = 0;
  private largeur = 0;
  private hauteur = 0;

  constructor(
    private c: CanvasRenderingContext2D,
    private fils: [number, number][],
    /** Moins d'animations demandé : fils et contours immobiles. */
    private calme: boolean,
  ) {}

  placer(boutons: Gelule[], largeur: number, hauteur: number) {
    this.boutons = boutons;
    this.largeur = largeur;
    this.hauteur = hauteur;
    this.bouts = this.fils.map(([a, b]) => [sortie(boutons[a], boutons[b]), sortie(boutons[b], boutons[a])]);
    // Les décharges en route visaient les anciennes places.
    this.decharges = [];
    this.etincelles = [];
  }

  /** Le bouton `i` se décharge vers tous ceux auxquels il est relié. */
  decharger(i: number) {
    if (this.calme || !this.boutons.length) return;
    const t = performance.now();
    this.fils.forEach(([a, b], f) => {
      if (a === i) this.lancer(f, false, t);
      else if (b === i) this.lancer(f, true, t);
    });
    this.contours.push({ i, u: 0, t, duree: 700, sens: 1 }, { i, u: 0.5, t, duree: 700, sens: 1 });
  }

  private lancer(f: number, retour: boolean, t: number) {
    const [a, b] = this.fils[f];
    const [x, y] = this.bouts[f];
    this.decharges.push({
      b: retour ? a : b,
      depart: retour ? y : x,
      arrivee: retour ? x : y,
      t,
      duree: alea(420, 680),
    });
  }

  /**
   * Un trait dont la tête est le dernier point. Dessiné d'un seul tenant,
   * trois fois (deux lueurs, puis le trait) : bout par bout, les lueurs se
   * chevauchaient en chapelet et l'animation était lourde.
   */
  private trait(points: XY[], epaisseur: number, force: number) {
    const { c } = this;
    const g = c.createLinearGradient(...points[0], ...points[points.length - 1]);
    for (const [place, teinte] of TEINTES) g.addColorStop(place, teinte);
    c.strokeStyle = g;
    c.beginPath();
    points.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
    for (const [largeur, opacite] of [[4.5, 0.12], [2.4, 0.25], [1, 1]]) {
      c.globalAlpha = force * opacite;
      c.lineWidth = epaisseur * largeur;
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  dessiner(t: number) {
    const { c, boutons } = this;
    c.clearRect(0, 0, this.largeur, this.hauteur);
    if (!boutons.length) return;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = "#39415a";
    c.lineWidth = 1.2;
    for (const [a, b] of this.bouts) {
      c.beginPath();
      c.moveTo(...a);
      c.lineTo(...b);
      c.stroke();
    }

    // Deux lumières tournent en permanence sur chaque contour, un bouton sur
    // deux dans l'autre sens.
    boutons.forEach((p, i) => {
      const sens = i % 2 ? 1 : -1;
      for (const moitie of [0, 0.5]) {
        const u = (this.calme ? 0.3 : t / 1700) * sens + i * 0.17 + moitie;
        this.trait(
          Array.from({ length: PAS + 1 }, (_, k) => surLeContour(p, u + (sens * 0.2 * k) / PAS)),
          2.4,
          0.95,
        );
      }
    });
    if (this.calme) return;

    this.decharges = this.decharges.filter((d) => {
      const p = Math.max(0, (t - d.t) / d.duree);
      const dx = d.arrivee[0] - d.depart[0];
      const dy = d.arrivee[1] - d.depart[1];
      const l = Math.hypot(dx, dy) || 1;
      const points: XY[] = [];
      for (let k = 0; k <= 12; k++) {
        const v = Math.min(1, Math.max(0, p * 1.45 - 0.45 + (0.45 * k) / 12));
        // Le zigzag, nul aux deux bouts du fil.
        const z = alea(-7, 7) * Math.sin(Math.PI * v);
        points.push([d.depart[0] + dx * v - (dy / l) * z, d.depart[1] + dy * v + (dx / l) * z]);
      }
      this.trait(points, 2.6, 1);
      if (p < 1) return true;
      // Arrivée : le contour s'électrise dans les deux sens, des étincelles.
      const u = auPlusPres(boutons[d.b], d.arrivee);
      this.contours.push({ i: d.b, u, t, duree: 520, sens: 1 }, { i: d.b, u, t, duree: 520, sens: -1 });
      for (let k = 0; k < 6; k++) {
        this.etincelles.push({
          x: d.arrivee[0],
          y: d.arrivee[1],
          angle: alea(0, Math.PI * 2),
          longueur: alea(8, 26),
          t,
        });
      }
      return false;
    });

    this.contours = this.contours.filter((r) => {
      const p = Math.max(0, (t - r.t) / r.duree);
      if (p >= 1) return false;
      const points: XY[] = [];
      for (let k = 0; k <= PAS; k++) {
        const u = r.u + r.sens * (0.5 * p - 0.22 * (1 - k / PAS) * Math.min(1, p * 3));
        const [x, y] = surLeContour(boutons[r.i], u);
        points.push([x + alea(-1.75, 1.75), y + alea(-1.75, 1.75)]);
      }
      this.trait(points, 3, 1 - p * 0.5);
      return true;
    });

    this.etincelles = this.etincelles.filter((e) => {
      const p = Math.max(0, (t - e.t) / 260);
      if (p >= 1) return false;
      const points: XY[] = [];
      for (let k = 0; k <= 4; k++) {
        const d = e.longueur * 0.6 * (p + k / 4);
        points.push([e.x + Math.cos(e.angle) * d + alea(-2, 2), e.y + Math.sin(e.angle) * d + alea(-2, 2)]);
      }
      this.trait(points, 1.5, 1 - p);
      return true;
    });

    if (t > this.prochaine) {
      this.lancer(Math.floor(Math.random() * this.fils.length), Math.random() < 0.5, t);
      this.prochaine = t + alea(110, 300);
    }
  }
}
