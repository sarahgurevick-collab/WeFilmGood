"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import styles from "./LieuxSurGlobe.module.css";

/**
 * Les lieux validés par l'auteur (02/01/2027, Sarah) : à gauche le globe de
 * l'accueil en vue d'ensemble, une épingle rouge par lieu (« Pour la carte une
 * vision d'ensemble est bien ») ; à droite les photos en grand (« ce qui est
 * important ce sont les images sur la droite »). Passer sur une photo grossit
 * son épingle. Un lieu dont la ville n'est pas dans la liste du site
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

  if (lieux.length === 0) return null;
  return (
    <div className={styles.bloc} data-libre>
      {places.length > 0 && (
        <div className={styles.globe}>
          <canvas ref={toile} aria-label={`Globe : ${places.map((l) => l.ville).join(", ")}`} role="img" />
        </div>
      )}
      <div className={styles.photos}>
        {lieux.map((l) => (
          <Link
            key={l.id}
            href={`/lieux/${l.id}`}
            className={styles.lieu}
            onPointerEnter={() => survol.current?.(l.id)}
            onPointerLeave={() => survol.current?.(null)}
            onFocus={() => survol.current?.(l.id)}
            onBlur={() => survol.current?.(null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {l.photo ? <img src={l.photo} alt="" draggable={false} /> : <span />}
            <strong>{l.nom}</strong>
            <small>
              {l.ville} · {l.badge}
            </small>
          </Link>
        ))}
      </div>
    </div>
  );
}
