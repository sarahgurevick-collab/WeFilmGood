"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styles from "./LieuxSurGlobe.module.css";

/**
 * Les lieux validés par l'auteur (02/01/2027, Sarah) : à gauche le globe de
 * l'accueil en vue d'ensemble, une épingle rouge par lieu (« Pour la carte une
 * vision d'ensemble est bien ») ; à droite les photos en grand (« ce qui est
 * important ce sont les images sur la droite »), en paquet de cartes à faire
 * glisser ; l'épingle du lieu du dessus est la plus grosse. Un lieu dont la ville n'est pas dans la liste du site
 * n'a pas d'épingle ; sans aucune épingle, pas de globe.
 */
export type LieuSurGlobe = {
  id: string;
  nom: string;
  ville: string;
  badge: string;
  photo: string | null;
  position?: [number, number] | null;
};

type Couleur = [number, number, number];
const ROUGE: Couleur = [0.886, 0.137, 0.102];

/** L'angle du globe qui met ce point de la Terre face à nous (comme GlobePays). */
function anglesDe([lat, lng]: [number, number]): [number, number] {
  return [Math.PI - ((lng * Math.PI) / 180 - Math.PI / 2), (lat * Math.PI) / 180];
}

/** Le milieu des lieux, pour les avoir tous face à nous. */
function milieu(points: [number, number][]): [number, number] {
  let [x, y, z] = [0, 0, 0];
  for (const [lat, lng] of points) {
    const [la, lo] = [(lat * Math.PI) / 180, (lng * Math.PI) / 180];
    x += Math.cos(la) * Math.cos(lo);
    y += Math.cos(la) * Math.sin(lo);
    z += Math.sin(la);
  }
  return [(Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI, (Math.atan2(y, x) * 180) / Math.PI];
}

export default function LieuxSurGlobe({ lieux }: { lieux: LieuSurGlobe[] }) {
  const toile = useRef<HTMLCanvasElement>(null);
  // Grossit l'épingle du lieu survolé (un seul dessin, rien ne tourne).
  const survol = useRef<((id: string | null) => void) | null>(null);
  const places = lieux.filter((l): l is LieuSurGlobe & { position: [number, number] } => Array.isArray(l.position));
  // Une clé stable : le globe n'est refait que si les épingles changent.
  const cle = places.map((l) => `${l.id}:${l.position.join(",")}`).join("|");

  // Le globe est FIXE (02/01/2027, Sarah : « supprimer l'animation (inutile ici) et
  // zoomer sur une zone qui serait fixe ») : cadré et grossi une fois pour toutes sur
  // les lieux du projet, dessiné quand il arrive à l'écran, puis plus rien ne tourne.
  // L'outil de dessin (13 ko) n'est chargé qu'à ce moment-là.
  useEffect(() => {
    const canvas = toile.current;
    if (!canvas || places.length === 0) return;
    const centre = milieu(places.map((l) => l.position));
    const [phi, theta] = anglesDe(centre);
    // Le lieu le plus loin du centre, en angle : plus les lieux sont groupés, plus on grossit.
    const rad = (d: number) => (d * Math.PI) / 180;
    const ecart = Math.max(
      0,
      ...places.map((l) =>
        Math.acos(
          Math.min(
            1,
            Math.sin(rad(centre[0])) * Math.sin(rad(l.position[0])) +
              Math.cos(rad(centre[0])) * Math.cos(rad(l.position[0])) * Math.cos(rad(l.position[1] - centre[1])),
          ),
        ),
      ),
    );
    const scale = Math.min(2.6, Math.max(1, 0.5 / Math.sin(Math.min(ecart, Math.PI / 2) + 0.12)));
    const marqueurs = (enAvant: string | null) =>
      places.map((l) => ({ location: l.position, size: (l.id === enAvant ? 0.1 : 0.065) / scale, color: ROUGE }));

    let globe: { update: (etat: { markers?: ReturnType<typeof marqueurs>; phi?: number }) => void; destroy: () => void } | null = null;
    let parti = false;
    let image = 0;
    let fin = 0;
    // Quelques images au départ, le temps que la carte de la Terre soit chargée ; puis on s'arrête.
    const dessiner = () => {
      globe?.update({ phi });
      if (performance.now() < fin) image = requestAnimationFrame(dessiner);
    };
    const redessiner = (duree: number) => {
      fin = performance.now() + duree;
      cancelAnimationFrame(image);
      image = requestAnimationFrame(dessiner);
    };
    const creer = async () => {
      if (parti || canvas.offsetWidth === 0) return;
      parti = true;
      const { default: createGlobe } = await import("cobe");
      const largeur = canvas.offsetWidth;
      globe = createGlobe(canvas, {
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        width: largeur,
        height: largeur,
        phi,
        theta,
        scale,
        dark: 1,
        diffuse: 1.2,
        mapSamples: 16000,
        mapBrightness: 5,
        baseColor: [0.32, 0.32, 0.34],
        markerColor: ROUGE,
        glowColor: [0.1, 0.1, 0.11],
        markerElevation: 0.02,
        markers: marqueurs(null),
      });
      redessiner(1500);
    };
    survol.current = (id) => {
      globe?.update({ markers: marqueurs(id) });
      redessiner(60);
    };
    const veille = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) void creer();
    });
    veille.observe(canvas);
    return () => {
      survol.current = null;
      cancelAnimationFrame(image);
      veille.disconnect();
      globe?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);

  // Le paquet de cartes (02/01/2027, Sarah : « un système de cartes en main que tu fais
  // glisser », d'après le « Card Deck Carousel » de 21st.dev) : les photos des lieux
  // en pile ; on jette celle du dessus, elle repasse dessous. Les flèches rondes et
  // celles du clavier font pareil. Un clic sans glisser ouvre la fiche du lieu.
  const n = lieux.length;
  const routeur = useRouter();
  const [haut, setHaut] = useState(0);
  const [geste, setGeste] = useState<{ x: number; y: number; r: number; mode: "tire" | "vole" } | null>(null);
  const pile = useRef<HTMLDivElement>(null);
  const occupe = useRef(false);
  const tire = useRef<{ x: number; y: number; bouge: boolean } | null>(null);
  const dessus = lieux[Math.min(haut, n - 1)];

  // L'épingle du lieu du dessus est la plus grosse.
  useEffect(() => {
    survol.current?.(dessus?.id ?? null);
  }, [dessus?.id, cle]);

  const jeter = (sens: number, deX = 0, deY = 0) => {
    if (occupe.current || n < 2) return;
    occupe.current = true;
    const largeur = pile.current?.offsetWidth ?? 300;
    setGeste({ x: deX + sens * largeur * 1.25, y: deY - 40, r: sens * 16, mode: "vole" });
    window.setTimeout(() => {
      setGeste(null);
      setHaut((h) => (h + 1) % n);
      occupe.current = false;
    }, 420);
  };
  const reprendre = () => {
    if (occupe.current || n < 2) return;
    setHaut((h) => (h - 1 + n) % n);
  };

  if (n === 0) return null;
  return (
    <div className={styles.bloc} data-libre>
      {places.length > 0 && (
        <div className={styles.globe}>
          <canvas ref={toile} aria-label={`Globe : ${places.map((l) => l.ville).join(", ")}`} role="img" />
        </div>
      )}
      <div
        className={styles.paquet}
        role="region"
        aria-roledescription="carrousel"
        aria-label="Les lieux du projet"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") jeter(1);
          else if (e.key === "ArrowLeft") reprendre();
          else return;
          e.preventDefault();
        }}
      >
        <div ref={pile} className={styles.pile}>
          {lieux.map((l, i) => {
            const rang = (((i - haut) % n) + n) % n;
            const d = Math.min(rang, 3);
            const enMain = rang === 0 && geste;
            // Une inclinaison fixe par carte, entre -6 et 6 degrés.
            const penche = ((((i + 1) * 2654435761) >>> 0) / 4294967296) * 12 - 6;
            return (
              <div
                key={l.id}
                className={styles.carte}
                data-haut={rang === 0}
                data-mode={enMain ? geste.mode : undefined}
                style={{
                  transform: enMain
                    ? `translate(${geste.x}px, ${geste.y}px) rotate(${geste.r}deg)`
                    : `translateY(${-d * 14}px) scale(${1 - d * 0.055}) rotate(${rang === 0 ? 0 : penche.toFixed(2)}deg)`,
                  zIndex: enMain ? n + 1 : n - rang,
                  opacity: rang > 3 ? 0 : 1,
                  filter: rang === 0 ? "none" : `brightness(${1 - d * 0.12})`,
                }}
                aria-hidden={rang === 0 ? undefined : true}
                onPointerDown={
                  rang === 0
                    ? (e) => {
                        if (occupe.current || (e.pointerType === "mouse" && e.button !== 0)) return;
                        e.currentTarget.setPointerCapture(e.pointerId);
                        tire.current = { x: e.clientX, y: e.clientY, bouge: false };
                      }
                    : undefined
                }
                onPointerMove={
                  rang === 0
                    ? (e) => {
                        const t = tire.current;
                        if (!t) return;
                        const [dx, dy] = [e.clientX - t.x, e.clientY - t.y];
                        if (Math.abs(dx) > 6) t.bouge = true;
                        if (t.bouge && n > 1) setGeste({ x: dx, y: dy, r: dx * 0.05, mode: "tire" });
                      }
                    : undefined
                }
                onPointerUp={
                  rang === 0
                    ? (e) => {
                        const t = tire.current;
                        tire.current = null;
                        if (!t) return;
                        const [dx, dy] = [e.clientX - t.x, e.clientY - t.y];
                        if (!t.bouge) {
                          // Un clic sans glisser : la fiche du lieu.
                          routeur.push(`/lieux/${l.id}`);
                        } else if (Math.abs(dx) > (pile.current?.offsetWidth ?? 300) * 0.25) {
                          jeter(dx > 0 ? 1 : -1, dx, dy);
                        } else {
                          setGeste(null);
                        }
                      }
                    : undefined
                }
                onPointerCancel={() => {
                  tire.current = null;
                  setGeste(null);
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {l.photo ? <img src={l.photo} alt={rang === 0 ? l.nom : ""} draggable={false} /> : null}
              </div>
            );
          })}
        </div>
        <div className={styles.legende}>
          {n > 1 && (
            <button type="button" className={styles.fleche} aria-label="Lieu précédent" onClick={reprendre}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </button>
          )}
          <Link href={`/lieux/${dessus.id}`} className={styles.texte} key={dessus.id}>
            <strong>{dessus.nom}</strong>
            <small>
              {dessus.ville} · {dessus.badge}
            </small>
          </Link>
          {n > 1 && (
            <>
              <span className={styles.rang} aria-hidden="true">
                <b>{String(haut + 1).padStart(2, "0")}</b> / {String(n).padStart(2, "0")}
              </span>
              <button type="button" className={styles.fleche} aria-label="Lieu suivant" onClick={() => jeter(1)}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="m6 3 5 5-5 5" stroke="currentColor" strokeWidth="1.4" />
                </svg>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
