"use client";

/**
 * Le bouton « Envoyer » qui se plie en avion de papier (07/12, Sarah :
 * « Bouton SEND que j'aimerais utiliser », « Le rouge »). Posé dans la
 * messagerie entre membres : au clic, le bouton se plie, l'avion s'envole,
 * et le formulaire qui le contient part au moment du lancer.
 *
 * D'après « Dart — Paper Plane Send Button », pièce gratuite de Code and
 * Chill (https://codeandchill.store/components/dart). Le moteur est le leur,
 * à l'identique ; ce qui change ici : le rouge du site à la place de
 * l'ivoire, la taille, et le branchement sur le formulaire.
 *
 * Forme : un rectangle aux coins à peine arrondis, exception voulue à la
 * règle des boutons ronds — c'est ce rectangle qui se plie.
 *
 * `fete` : l'habit de fête des 10 ans (08/12, Sarah : « tant que c'est
 * l'anniversaire des 10 ans et dans quelques mois, on mettra ce bouton plus
 * sage »). Le dégradé « nébuleuse » de l'accueil à la place du rouge ; chaque
 * pan de l'avion garde la couleur qu'il avait sur la feuille. Sans `fete`,
 * le bouton est le rouge d'origine, inchangé : pour revenir au bouton sage,
 * il suffit de retirer `fete` là où il est posé.
 *
 * `motEnvoye` : le mot qui arrive à côté de la coche une fois l'avion parti.
 * Vide tant que Sarah n'a pas validé de libellé : la coche vient seule.
 */
import { useCallback, useEffect, useId, useRef, useState } from "react";

type Etat = "idle" | "folding" | "sent" | "resetting";

const D = Math.PI / 180;
const A = 134 / 334;
const RAD = 20 / 334;
const h = A / 2;
const SPLAY = 13.5 * D;
const CXo = 2 * h * Math.tan(SPLAY);
const A1 = 90 * D;

const TH_MID = 52.95 * D;
const TH_END = 83.1 * D;
const TY_END = 28.1 * D;
const TX_END = -40.0 * D;
const TZ_END = 104.2 * D;
const TURN_DX = -0.1658;
const TURN_DY = 0.0783;
const NOSE0 = 28.46 * D;

/* La chronologie, en millisecondes depuis le clic. */
type Span = readonly [number, number];
const T_FOLD: Span = [0, 100];
const T_CREASE: Span = [183, 533];
const T_TURN: Span = [383, 650];
const T_DRAW: Span = [650, 833];
const T_THROW: Span = [833, 1100];
const T_FADE: Span = [1017, 1100];
const T_SENT = 1283;
const T_WORD: Span = [1283, 1383];
const T_TICK: Span = [1383, 1533];
const T_REST = 1533;
const BACK_GAP = 67;
const BACK_LEN = 183;
/* Le formulaire part quand l'avion est lancé et s'est effacé. */
const T_ENVOI = T_THROW[1];
/* Combien de temps la coche reste avant le retour du bouton. */
const TENUE = 1500;

const DRAW_X = -0.3545;
const DRAW_Y = 0.2739 * A;
const V_X = 7.918;
const V_Y = -2.954;
const ACC_Y = -7.032 * 2;
const REL_X = -0.4341;
const REL_Y = 0.2836 * A;
const WAKE_LAG = 0.095;
const WAKE_SEP = 0.105;

type Ease = (t: number) => number;
function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let u = t;
    for (let i = 0; i < 8; i++) {
      const x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3 - t;
      const d = 3 * (1 - u) ** 2 * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2);
      if (Math.abs(d) < 1e-6) break;
      u = Math.min(1, Math.max(0, u - x / d));
    }
    const y = 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u ** 3;
    return Math.min(1, Math.max(0, y));
  };
}
const easeFold = bezier(0, 0.197, 0, 0.582);
const easeCrease = bezier(0, 0.108, 0.369, 1.051);
const easeTurn = bezier(1, 1.059, 0.988, 0.55);
const easeDrawX = bezier(0.725, 0.681, 0.969, 0.997);
const easeDrawY = bezier(0.15, 0.24, 0.603, 0.838);
const easeOut = bezier(0.22, 1, 0.36, 1);
const span = ([a, b]: Span, t: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

interface V { x: number; y: number; z: number }
const vec = (x: number, y: number, z = 0): V => ({ x, y, z });
const sub = (a: V, b: V) => vec(a.x - b.x, a.y - b.y, a.z - b.z);
const add = (a: V, b: V) => vec(a.x + b.x, a.y + b.y, a.z + b.z);
const mul = (a: V, s: number) => vec(a.x * s, a.y * s, a.z * s);
const dot = (a: V, b: V) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V, b: V) => vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const unit = (a: V) => mul(a, 1 / (Math.hypot(a.x, a.y, a.z) || 1));
function rotAxis(p: V, o: V, u: V, ang: number) {
  const d = sub(p, o), c = Math.cos(ang), s = Math.sin(ang);
  return add(o, add(add(mul(d, c), mul(cross(u, d), s)), mul(u, dot(u, d) * (1 - c))));
}
const rotZ = (p: V, a: number) => vec(p.x * Math.cos(a) - p.y * Math.sin(a), p.x * Math.sin(a) + p.y * Math.cos(a), p.z);
const rotX = (p: V, a: number) => vec(p.x, p.y * Math.cos(a) - p.z * Math.sin(a), p.y * Math.sin(a) + p.z * Math.cos(a));
const rotY = (p: V, a: number) => vec(p.x * Math.cos(a) + p.z * Math.sin(a), p.y, -p.x * Math.sin(a) + p.z * Math.cos(a));

const LIGHT = unit(vec(-0.4, -0.62, -0.68));

interface Pose {
  a1: number; th: number; ty: number; tx: number; tz: number; ins: number;
  x: number; y: number; nose: number; flap: number; fade: number;
}
interface Facet { flap: boolean; pts: V[] }

function facets({ a1, th, ty, tx, tz, ins }: Pose): Facet[] {
  const N = vec(0, -h + ins);
  const TL = vec(-0.5 + ins, -h + ins), TR = vec(0.5 - ins, -h + ins);
  const BL = vec(-0.5 + ins, h - ins), BR = vec(0.5 - ins, h - ins);
  const CL = vec(CXo, h - ins), CR = vec(-CXo, h - ins);
  const uL = unit(sub(BL, N)), uR = unit(sub(BR, N));
  const wL = unit(sub(CL, N)), wR = unit(sub(CR, N));
  const TLf = rotAxis(TL, N, uL, -a1);
  const TRf = rotAxis(TR, N, uR, a1);
  const L = (p: V) => rotAxis(p, N, wL, -th);
  const Rt = (p: V) => rotAxis(p, N, wR, th);
  const att = (p: V) => rotZ(rotX(rotY(p, ty), tx), tz);
  const mk = (fn: (p: V) => V, pts: V[]) => pts.map((p) => att(fn(p)));
  return [
    { flap: true, pts: mk(L, [N, TLf, BL]) },
    { flap: true, pts: mk(Rt, [N, BR, TRf]) },
    { flap: false, pts: mk(L, [N, BL, CL]) },
    { flap: false, pts: mk(Rt, [N, CR, BR]) },
  ];
}

function sample(t: number): Pose {
  const a1 = easeFold(span(T_FOLD, t)) * A1;
  const ins = RAD * (1 - Math.min(1, a1 / (32 * D)));
  const kCrease = easeCrease(span(T_CREASE, t));
  const kTurn = easeTurn(span(T_TURN, t));
  const th = TH_MID * kCrease + (TH_END - TH_MID) * kTurn;
  let x = TURN_DX * kTurn, y = TURN_DY * kTurn, nose = NOSE0;

  if (t >= T_DRAW[0]) {
    const k = span(T_DRAW, t);
    x = TURN_DX + DRAW_X * easeDrawX(k);
    y = TURN_DY + DRAW_Y * easeDrawY(k);
    nose = NOSE0 + (20.7 * D - NOSE0) * k;
  }
  if (t >= T_THROW[0]) {
    const s = (t - T_THROW[0]) / 1000;
    x = REL_X + V_X * s;
    y = REL_Y + V_Y * s + 0.5 * ACC_Y * s * s;
    nose = Math.atan2(-(V_Y + ACC_Y * s), V_X);
  }
  return {
    a1, th, ins, x, y, nose,
    ty: TY_END * kTurn, tx: TX_END * kTurn, tz: TZ_END * kTurn,
    flap: 1 - Math.min(1, th / (20 * D)),
    fade: 1 - span(T_FADE, t),
  };
}

function wakePath(t: number, side: 1 | -1) {
  if (t < T_THROW[0]) return "";
  const pts: string[] = [];
  for (let i = 0; i <= 10; i++) {
    const s = (t - T_THROW[0]) / 1000 - WAKE_LAG * (i / 10);
    if (s < 0) break;
    const x = REL_X + V_X * s, y = REL_Y + V_Y * s + 0.5 * ACC_Y * s * s;
    const a = Math.atan2(-(V_Y + ACC_Y * s), V_X);
    const px = x - Math.sin(a) * WAKE_SEP * side - Math.cos(a) * 0.16;
    const py = y - Math.cos(a) * WAKE_SEP * side + Math.sin(a) * 0.16;
    pts.push(`${px.toFixed(4)} ${py.toFixed(4)}`);
  }
  return pts.length < 3 ? "" : `M${pts.join("L")}`;
}

const mouvementReduit = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Le papier est au rouge du site (#DA2C25) : face éclairée, face à l'ombre.
   Le dessin de l'avion a la taille exacte du bouton et déborde sans compter
   dans la largeur de la page : pas de défilement de côté sur téléphone. */
const STYLES = `
.dt-root{
  --u:48px; --w:calc(var(--u) / .40120); --r:calc(var(--w) * .0599);
  --dt-paper:#DA2C25; --dt-paper-lit:#ea4a43; --dt-paper-low:#c9261f; --dt-paper-dim:#8f1712;
  --dt-ink:#ffffff; --dt-accent:#DA2C25; --dt-wake:rgba(218,44,37,.5);
  position:relative; display:flex; flex-direction:column; align-items:center;
}
.dt-seat{ position:relative; width:var(--w); height:var(--u); }
.dt-btn{
  position:absolute; inset:0; display:grid; place-items:center; margin:0; padding:0; border:0;
  border-radius:var(--r); cursor:pointer; font:inherit; color:var(--dt-ink);
  -webkit-tap-highlight-color:transparent;
  background:linear-gradient(180deg,var(--dt-paper-lit) 0%,var(--dt-paper) 52%,var(--dt-paper-low) 100%);
  box-shadow:0 1px 2px rgba(0,0,0,.25),0 10px 22px -12px rgba(218,44,37,.7);
  transition:box-shadow .26s cubic-bezier(.4,0,.2,1);
}
.dt-btn:disabled{ cursor:default; }
@media (hover:hover){
  .dt-root[data-state="idle"] .dt-btn:hover{
    box-shadow:0 1px 2px rgba(0,0,0,.25),0 14px 30px -12px rgba(218,44,37,.95);
  }
}
.dt-btn:focus-visible{ outline:2px solid var(--dt-accent); outline-offset:4px; }
.dt-label{ font-weight:700; white-space:nowrap; text-align:center; line-height:1.15; font-size:calc(var(--u) * var(--dt-lettre,.34)); color:var(--dt-ink); transition:opacity .1s linear; }
.dt-root[data-state="folding"] .dt-btn,.dt-root[data-state="sent"] .dt-btn{ opacity:0; pointer-events:none; transition:none; }
.dt-root:not([data-state="idle"]) .dt-label{ opacity:0; }
.dt-root[data-state="resetting"] .dt-btn{
  opacity:var(--btn-in,1); transform:translateY(calc(var(--drop,0) * var(--u))); transition:none;
}
.dt-air{ position:absolute; inset:0; width:100%; height:100%; overflow:visible; pointer-events:none; opacity:0; }
.dt-root[data-state="folding"] .dt-air{ opacity:var(--air,1); }
.dt-facet{
  --l:.7;
  fill:color-mix(in oklab,var(--dt-paper-lit) calc(var(--l) * 100%),var(--dt-paper-dim));
  stroke:color-mix(in oklab,var(--dt-paper-lit) calc(var(--l) * 100%),var(--dt-paper-dim));
  stroke-width:.026; stroke-linejoin:round; paint-order:stroke fill;
}
.dt-wake path{ fill:none; stroke:var(--dt-wake); stroke-width:.023; stroke-linecap:round; opacity:.5; }
.dt-verdict{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
  gap:calc(var(--u) * .2); opacity:0; pointer-events:none; }
.dt-root[data-state="sent"] .dt-verdict,.dt-root[data-state="resetting"] .dt-verdict{ opacity:var(--verdict,1); }
.dt-tick{ width:calc(var(--u) * .36); height:calc(var(--u) * .36); overflow:visible; flex:none; }
.dt-tick path{ fill:none; stroke:var(--dt-accent); stroke-width:3; stroke-linecap:round; stroke-linejoin:round;
  stroke-dasharray:100; stroke-dashoffset:calc(100 - var(--tick,0) * 100);
  opacity:calc(var(--tick,0) * 6); }
.dt-word{ font-weight:700; font-size:calc(var(--u) * .34); color:inherit;
  transform:translateX(calc(var(--w) * -.051 * (1 - var(--word,0)))); opacity:var(--word,0); }
.dt-sr{ position:absolute; width:1px; height:1px; margin:-1px; padding:0; overflow:hidden;
  clip-path:inset(50%); white-space:nowrap; }
.dt-root[data-fete]{ --dt-accent:#ec4899; --dt-wake:rgba(236,72,153,.55); }
.dt-root[data-fete] .dt-btn{
  border:1px solid rgba(255,255,255,.28);
  background:linear-gradient(120deg,#06b6d4,#8b5cf6,#ec4899,#f59e0b,#06b6d4);
  background-size:300% 300%; animation:dt-nebuleuse 5s ease infinite;
  text-shadow:0 1px 2px rgba(0,0,0,.35);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.55),0 0 0 5px rgba(255,255,255,.1),0 0 0 6px rgba(255,255,255,.32),
    -14px 0 34px rgba(6,182,212,.45),0 0 38px rgba(139,92,246,.45),14px 0 34px rgba(245,158,11,.4);
}
@media (hover:hover){
  .dt-root[data-fete][data-state="idle"] .dt-btn:hover{
    box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 0 0 5px rgba(255,255,255,.16),0 0 0 6px rgba(255,255,255,.5),
      -18px 0 48px rgba(6,182,212,.65),0 0 56px rgba(236,72,153,.6),18px 0 48px rgba(245,158,11,.6);
  }
}
@keyframes dt-nebuleuse{ 0%,100%{background-position:0% 50%} 50%{background-position:100% 50%} }
@media (forced-colors:active){
  .dt-btn{ background:ButtonFace; border:1px solid ButtonText; box-shadow:none; }
  .dt-label{ color:ButtonText; }
}
@media (prefers-reduced-motion:reduce){
  .dt-root[data-fete] .dt-btn{ animation:none; }
  .dt-air{ display:none; }
  .dt-root[data-state] .dt-btn,.dt-root[data-state] .dt-verdict{ transition:opacity .18s linear; }
  .dt-word{ transform:none; }
  .dt-tick path{ stroke-dashoffset:0; }
}
`;

/* L'habit de fête : la couleur de chaque pan (aile gauche, aile droite,
   corps gauche, corps droit), prise là où il se trouvait sur la feuille. */
const PANS_FETE = [
  ["#06b6d4", "#a855f7"],
  ["#f0609a", "#f59e0b"],
  ["#8b5cf6", "#d946b8"],
  ["#ec4899", "#f2726f"],
] as const;

export default function BoutonAvion({
  label = "Envoyer",
  motEnvoye = "",
  hauteur,
  lettre,
  fete = false,
}: {
  /** L'habit de fête des 10 ans : le dégradé à la place du rouge. */
  fete?: boolean;
  /** Le texte du bouton (un retour à la ligne est possible). */
  label?: React.ReactNode;
  /** Le mot à côté de la coche après l'envol ; vide = la coche seule. */
  motEnvoye?: string;
  /** Hauteur du bouton en pixels (48 sans rien dire) ; la largeur suit. */
  hauteur?: number;
  /** Taille des lettres, en part de la hauteur (0,34 sans rien dire). */
  lettre?: number;
}) {
  const [etat, setEtat] = useState<Etat>("idle");
  const [annonce, setAnnonce] = useState("");
  const idPans = `pan${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const slotRefs = useRef<(SVGPathElement | null)[]>([]);
  const wakeARef = useRef<SVGPathElement>(null);
  const wakeBRef = useRef<SVGPathElement>(null);
  const refocus = useRef(false);
  const mot = useRef(motEnvoye);
  useEffect(() => {
    mot.current = motEnvoye;
  }, [motEnvoye]);

  const api = useRef<{ envoyer: () => void } | null>(null);

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const el: HTMLDivElement = node;
    let raf = 0, t0 = 0, timer = 0, enVol = false, parti = false, st: Etat = "idle";
    const backAt = T_REST + TENUE + BACK_GAP;

    const prop = (k: string, v: string) => el.style.setProperty(k, v);
    const set = (v: Etat) => { st = v; setEtat(v); };
    /* Le formulaire part comme si l'on avait touché un bouton d'envoi. */
    const partir = () => {
      if (parti) return;
      parti = true;
      btnRef.current?.form?.requestSubmit();
    };

    function paint(t: number) {
      const s = sample(t);
      const F = facets(s);
      const order = F.map((f, i) => [i, (f.pts[0].z + f.pts[1].z + f.pts[2].z) / 3] as const)
        .sort((a, b) => b[1] - a[1]).map((r) => r[0]);
      const c = Math.cos(s.nose - NOSE0), sn = Math.sin(s.nose - NOSE0);
      order.forEach((fi, slot) => {
        const e = slotRefs.current[slot];
        if (!e) return;
        const f = F[fi];
        const n = cross(sub(f.pts[1], f.pts[0]), sub(f.pts[2], f.pts[0]));
        const l = 0.45 + 0.55 * Math.min(1, Math.abs(dot(unit(n), LIGHT)));
        const d = f.pts.map((p) => {
          const x = p.x * c + p.y * sn + s.x, y = -p.x * sn + p.y * c + s.y;
          return `${x.toFixed(4)} ${y.toFixed(4)}`;
        });
        e.setAttribute("d", `M${d[0]}L${d[1]}L${d[2]}Z`);
        if (el.hasAttribute("data-fete")) {
          const pan = `url(#${el.dataset.pans}${fi})`;
          e.style.setProperty("fill", pan);
          e.style.setProperty("stroke", pan);
          e.style.setProperty("filter", `brightness(${(l + 0.1).toFixed(3)})`);
        }
        e.style.setProperty("--l", l.toFixed(3));
        e.style.setProperty("stroke-width", (2 * s.ins).toFixed(4));
        e.style.setProperty("opacity", f.flap ? s.flap.toFixed(3) : "1");
      });
      wakeARef.current?.setAttribute("d", wakePath(t, 1));
      wakeBRef.current?.setAttribute("d", wakePath(t, -1));
      prop("--air", s.fade.toFixed(3));
      prop("--word", easeOut(span(T_WORD, t)).toFixed(3));
      prop("--tick", easeOut(span(T_TICK, t)).toFixed(3));
      const back: Span = [backAt, backAt + BACK_LEN];
      prop("--verdict", (1 - span(back, t)).toFixed(3));
      if (t >= backAt) {
        const k = easeOut(span(back, t));
        prop("--drop", (-0.097 * (1 - k)).toFixed(4));
        prop("--btn-in", k.toFixed(3));
      }
    }

    function finish(reduit = false) {
      enVol = false;
      raf = 0;
      if (reduit) { set("idle"); return; }
      for (const k of ["--word", "--tick", "--verdict", "--air", "--drop", "--btn-in"]) el.style.removeProperty(k);
      set("idle");
      paint(0);
    }

    function tick(now: number) {
      const t = now - t0;
      paint(t);
      if (t >= T_ENVOI) partir();
      if (t >= T_SENT && st === "folding") { set("sent"); setAnnonce(mot.current); }
      if (t >= backAt && st === "sent") set("resetting");
      if (t >= backAt + BACK_LEN) { finish(); return; }
      raf = requestAnimationFrame(tick);
    }

    function envoyer() {
      if (enVol) return;
      const form = btnRef.current?.form;
      /* Un champ obligatoire vide : le navigateur le signale, rien ne s'envole. */
      if (form && !form.reportValidity()) return;
      enVol = true;
      parti = false;
      refocus.current = document.activeElement === btnRef.current;
      setAnnonce("");
      if (mouvementReduit()) {
        prop("--word", "1");
        prop("--tick", "1");
        prop("--verdict", "1");
        set("sent");
        setAnnonce(mot.current);
        partir();
        timer = window.setTimeout(() => finish(true), TENUE);
        return;
      }
      set("folding");
      t0 = performance.now();
      paint(0);
      raf = requestAnimationFrame(tick);
    }

    api.current = { envoyer };
    paint(0);

    /* La touche Entrée dans une case d'une ligne lance l'avion, comme un
       clic : le bouton n'est pas un bouton d'envoi ordinaire, sans cela la
       touche partirait sans animation, ou ne ferait rien. */
    const form = btnRef.current?.form;
    const surEntree = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.isComposing || !(e.target instanceof HTMLInputElement)) return;
      e.preventDefault();
      envoyer();
    };
    form?.addEventListener("keydown", surEntree);

    return () => {
      form?.removeEventListener("keydown", surEntree);
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      api.current = null;
    };
  }, []);

  useEffect(() => {
    if (etat === "idle" && refocus.current) {
      refocus.current = false;
      const a = document.activeElement;
      if (!a || a === document.body) btnRef.current?.focus({ preventScroll: true });
    }
  }, [etat]);

  const onClick = useCallback(() => api.current?.envoyer(), []);

  return (
    <div
      ref={rootRef}
      className="dt-root"
      data-state={etat}
      data-fete={fete ? "" : undefined}
      data-pans={idPans}
      style={
        {
          ...(hauteur ? { "--u": `${hauteur}px` } : {}),
          ...(lettre ? { "--dt-lettre": String(lettre) } : {}),
        } as React.CSSProperties
      }
    >
      <style>{STYLES}</style>
      <div className="dt-seat">
        <button
          ref={btnRef}
          type="button"
          className="dt-btn"
          disabled={etat !== "idle"}
          onClick={onClick}
        >
          <span className="dt-label">{label}</span>
        </button>

        <svg className="dt-air" viewBox={`-0.5 ${-h} 1 ${A}`} aria-hidden="true" focusable="false">
          {fete && (
            <defs>
              {PANS_FETE.map(([a, b], i) => (
                <linearGradient key={i} id={`${idPans}${i}`}>
                  <stop offset="0" stopColor={a} />
                  <stop offset="1" stopColor={b} />
                </linearGradient>
              ))}
            </defs>
          )}
          <g className="dt-wake">
            <path ref={wakeARef} />
            <path ref={wakeBRef} />
          </g>
          <g>
            {[0, 1, 2, 3].map((i) => (
              <path key={i} className="dt-facet" ref={(n) => { slotRefs.current[i] = n; }} />
            ))}
          </g>
        </svg>

        <span className="dt-verdict" aria-hidden="true">
          <svg className="dt-tick" viewBox="0 0 24 24" focusable="false">
            <path d="M3.4 12.6 9.4 18.4 20.6 5.8" pathLength={100} />
          </svg>
          {motEnvoye && <span className="dt-word">{motEnvoye}</span>}
        </span>
      </div>
      <p className="dt-sr" role="status" aria-live="polite">{annonce}</p>
    </div>
  );
}
