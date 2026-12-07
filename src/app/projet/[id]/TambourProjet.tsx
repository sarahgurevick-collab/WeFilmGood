"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Bandeau from "@/components/Bandeau";
import Surligne from "@/components/Surligne";
import VideopitchLecteur from "@/components/VideopitchLecteur";
import { prendreLaPlace } from "@/app/admin/profils/prise-de-place";
import BlocComedyPitch from "./BlocComedyPitch";
import { LignesMembre, type MembreEquipe, type PersonnageCadre } from "./CadreEquipe";
import ContactEnveloppe from "./ContactEnveloppe";
import { lignesDuTambour, type LigneTambour } from "./tambour-lignes";
import comedy from "./comedypitch.module.css";
import styles from "./tambour.module.css";

/** L'écart entre deux lignes du rouleau, en pixels. */
const PAS = 50;

type Film = { titre: string; annee: number | null; realisateur: string | null };

/** Ceux qui ont une photo d'abord, puis l'ordre de l'auteur ; cinq au plus (06/12, Sarah). */
function choisir(liste: PersonnageCadre[]) {
  return [...liste.filter((p) => p.portrait), ...liste.filter((p) => !p.portrait)].slice(0, 5);
}

const initiale = (nom: string) => nom.trim().charAt(0).toUpperCase();

/** x, y : le point d'où la fiche s'ouvre en cercle (« 123px », ou « 50% »). */
type Fiche =
  | { genre: "personnage"; p: PersonnageCadre; x: string; y: string }
  | { genre: "membre"; m: MembreEquipe; x: string; y: string }
  | { genre: "film"; f: Film; x: string; y: string };

type Astre = { r: number; dep: number; sens: number };

/**
 * Fait tourner des ronds autour d'un centre : chacun a son rayon, son angle
 * de départ et son sens. La ronde s'arrête sous la souris et quand une
 * fiche est ouverte par-dessus.
 */
function useRonde(astres: Astre[], periode: number, arret: boolean) {
  const refs = useRef<(HTMLElement | null)[]>([]);
  const survol = useRef(false);
  const enArret = useRef(arret);
  useEffect(() => {
    enArret.current = arret;
  }, [arret]);
  useEffect(() => {
    let tour = 0;
    let avant = performance.now();
    let id = 0;
    const pose = () =>
      astres.forEach((a, i) => {
        const el = refs.current[i];
        if (!el) return;
        const angle = a.dep + tour * a.sens;
        el.style.transform = `translate(${(a.r * Math.cos(angle)).toFixed(1)}px, ${(a.r * Math.sin(angle)).toFixed(1)}px)`;
      });
    pose();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const avance = (t: number) => {
      const dt = Math.min((t - avant) / 1000, 0.1);
      avant = t;
      if (!survol.current && !enArret.current) {
        tour += (dt * 2 * Math.PI) / periode;
        pose();
      }
      id = requestAnimationFrame(avance);
    };
    id = requestAnimationFrame(avance);
    return () => cancelAnimationFrame(id);
    // Les astres ne changent pas tant que la ligne est affichée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [astres.length, periode]);
  const souris = {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") survol.current = true;
    },
    onPointerLeave: () => {
      survol.current = false;
    },
  };
  return { refs, souris };
}

/** Le nom qui s'allume tour à tour sous les ronds (sauf le centre, toujours écrit). */
function useVedette(nombre: number, delai: number, arret: boolean) {
  const [vedette, setVedette] = useState(0);
  useEffect(() => {
    if (nombre < 1 || arret) return;
    const id = setInterval(() => setVedette((v) => (v % nombre) + 1), delai);
    return () => clearInterval(id);
  }, [nombre, delai, arret]);
  return vedette;
}

const taille = (t: number): CSSProperties => ({ width: t, height: t, margin: `${-t / 2}px 0 0 ${-t / 2}px` });

/**
 * Les personnages en orbite (maquette du 05/12, règle du 06/12) : le premier
 * principal au centre, les autres principaux sur le cercle proche, les
 * secondaires sur le cercle lointain ; cinq et cinq au plus, ceux qui ont
 * une photo d'abord. Les noms s'allument tour à tour.
 */
function OrbitePersonnages({
  personnages,
  ouvrir,
  arret,
}: {
  personnages: PersonnageCadre[];
  ouvrir: (p: PersonnageCadre, el: HTMLElement) => void;
  arret: boolean;
}) {
  const principaux = choisir(personnages.filter((p) => p.principal));
  const secondaires = choisir(personnages.filter((p) => !p.principal));
  const centre = principaux[0] ?? secondaires[0];
  const interieur = principaux.slice(1);
  const exterieur = secondaires.filter((p) => p !== centre);
  const liste = [
    ...(centre ? [{ p: centre, t: 92, classe: styles.centre, r: 0, dep: 0, sens: 0 }] : []),
    ...interieur.map((p, i) => ({ p, t: 64, classe: styles.principal, r: 86, dep: -Math.PI / 2 + (i * 2 * Math.PI) / interieur.length, sens: 1 })),
    ...exterieur.map((p, i) => ({
      p,
      t: 50,
      classe: styles.secondaire,
      r: 138,
      dep: -Math.PI / 2 + (i * 2 * Math.PI) / exterieur.length + Math.PI / exterieur.length,
      sens: -0.7,
    })),
  ];
  const { refs, souris } = useRonde(liste, 70, arret);
  const vedette = useVedette(liste.length - 1, 2200, arret);

  return (
    <div className={styles.orbite} {...souris}>
      <svg viewBox="0 0 330 330" aria-hidden="true">
        {interieur.length > 0 && <circle cx="165" cy="165" r="86" />}
        {exterieur.length > 0 && <circle cx="165" cy="165" r="138" />}
      </svg>
      {liste.map((a, i) => (
        <button
          key={a.p.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          className={`${styles.astre} ${a.classe}`}
          style={taille(a.t)}
          aria-label={a.p.nom}
          onClick={(e) => ouvrir(a.p, e.currentTarget)}
        >
          <span className={styles.rd}>
            {a.p.portrait ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={a.p.portrait} alt="" style={{ objectPosition: a.p.cadrage }} />
            ) : (
              <span className={styles.lettre}>{initiale(a.p.nom)}</span>
            )}
          </span>
          {a.p.comedypitch?.attend && <span className={`${comedy.pastille} ${styles.pastilleAstre}`} aria-hidden="true" />}
          <span className={`${styles.bulle} ${i === 0 || i === vedette ? styles.bulleVue : ""}`}>{a.p.nom}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * « Mon équipe » (maquette du 05/12) : le porteur du projet au centre, ses
 * talents sur un cercle autour de lui. L'auteur seul : un grand rond, son
 * nom, ses métiers, sa ville. L'enveloppe reste sous son portrait (06/12).
 */
function OrbiteEquipe({
  equipe,
  porteur,
  toucher,
  arret,
}: {
  equipe: MembreEquipe[];
  porteur: string;
  toucher: (m: MembreEquipe, el: HTMLElement) => void;
  arret: boolean;
}) {
  const centre = equipe.find((m) => m.cle === porteur) ?? equipe[0];
  const autres = equipe.filter((m) => m !== centre);
  const petit = Math.max(40, Math.min(62, Math.floor((2 * Math.PI * 118) / Math.max(1, autres.length)) - 14));
  const liste = [
    { m: centre, t: 104, r: 0, dep: 0, sens: 0 },
    ...autres.map((m, i) => ({ m, t: petit, r: 118, dep: -Math.PI / 2 + (i * 2 * Math.PI) / autres.length, sens: 1 })),
  ];
  const { refs, souris } = useRonde(liste, 50, arret);
  const vedette = useVedette(autres.length, 2600, arret);

  const portrait = (m: MembreEquipe) =>
    m.photo ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={m.photo} alt="" style={{ objectPosition: "50% 20%" }} />
    ) : (
      <span className={styles.lettre}>{initiale(m.nom)}</span>
    );
  const enveloppe = centre.contact && (
    <span className={styles.enveloppe}>
      <ContactEnveloppe
        href={centre.contact.href}
        adhesionRequise={centre.contact.adhesionRequise}
        gravityRequis={centre.contact.gravityRequis}
        indisponible={centre.contact.indisponible}
      />
    </span>
  );
  /** Un portrait qui se touche : la fiche en plein écran, ou le profil du membre. */
  const rond = (m: MembreEquipe, classe: string, style: CSSProperties | undefined, i: number, dedans: ReactNode) => {
    const pose = (el: HTMLElement | null) => {
      refs.current[i] = el;
    };
    if (m.deplie)
      return (
        <button key={m.cle} ref={pose} type="button" className={classe} style={style} aria-label={m.nom} onClick={(e) => toucher(m, e.currentTarget)}>
          {dedans}
        </button>
      );
    if (!m.enAttente && m.profileId)
      return (
        <Link key={m.cle} ref={pose} href={`/membres/${m.profileId}`} className={classe} style={style} aria-label={m.nom}>
          {dedans}
        </Link>
      );
    return (
      <div key={m.cle} ref={pose} className={`${classe} ${m.enAttente ? styles.attente : ""}`} style={style}>
        {dedans}
      </div>
    );
  };

  if (autres.length === 0)
    return (
      <div className={styles.seul}>
        {rond(centre, styles.rondSeul, undefined, 0, portrait(centre))}
        <strong>{centre.nom}</strong>
        {centre.role && <span className={styles.metiers}>{centre.role}</span>}
        {centre.lieu && <span className={styles.lieu}>{centre.lieu.texte}</span>}
        {enveloppe}
      </div>
    );

  return (
    <div className={styles.equipe}>
      <div className={styles.orbite} {...souris}>
        <svg viewBox="0 0 330 330" aria-hidden="true">
          <circle cx="165" cy="165" r="118" />
        </svg>
        {liste.map((a, i) =>
          rond(
            a.m,
            `${styles.astre} ${i === 0 ? styles.centre : styles.principal}`,
            taille(a.t),
            i,
            <>
              <span className={styles.rd}>{portrait(a.m)}</span>
              <span className={`${styles.bulle} ${styles.bulleMembre} ${i === 0 || i === vedette ? styles.bulleVue : ""}`}>
                {a.m.nom}
                {(a.m.enAttente || a.m.role) && <em>{a.m.enAttente ?? a.m.role?.split(" · ")[0]}</em>}
              </span>
            </>,
          ),
        )}
      </div>
      {enveloppe}
    </div>
  );
}

/**
 * « Inspirations » : les films cités par l'auteur, sur un seul cercle autour
 * de l'image du projet. Un film touché s'ouvre en plein écran.
 */
function OrbiteFilms({
  films,
  image,
  ouvrir,
  arret,
}: {
  films: Film[];
  image: string | null;
  ouvrir: (f: Film, el: HTMLElement) => void;
  arret: boolean;
}) {
  const largeur = Math.max(44, Math.min(72, Math.floor((2 * Math.PI * 118) / films.length) - 10));
  const liste = films.map((f, i) => ({ f, r: 118, dep: -Math.PI / 2 + (i * 2 * Math.PI) / films.length, sens: 1 }));
  const { refs, souris } = useRonde(liste, 90, arret);
  const hauteur = Math.round(largeur * 1.4);
  return (
    <div className={styles.orbite} {...souris}>
      <svg viewBox="0 0 330 330" aria-hidden="true">
        <circle cx="165" cy="165" r="118" />
      </svg>
      <span className={styles.centreFilms} style={image ? { backgroundImage: `url(${image})` } : undefined} aria-hidden="true" />
      {liste.map((a, i) => (
        <button
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          className={styles.film}
          style={{ width: largeur, height: hauteur, margin: `${-hauteur / 2}px 0 0 ${-largeur / 2}px` }}
          onClick={(e) => ouvrir(a.f, e.currentTarget)}
        >
          <span>{a.f.titre}</span>
        </button>
      ))}
    </div>
  );
}

const borne = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/**
 * La fiche projet vue par un membre (maquette « Fragile » du 05/12/2026,
 * que Sarah a désignée le 07/12 comme le modèle à suivre ; couverture et
 * règles du 06/12). Une seule scène, l'image du projet en fond :
 * d'abord la couverture ; puis le titre en très grand, et en bas le
 * rouleau — Logline, StoryPitch, Personnages, Mon équipe, Moodboard,
 * Inspirations — écrit en gros, à gauche, qui tourne sous le doigt.
 * Sans clic, la vidéo, les orbites et le moodboard arrivent seuls quand le
 * rouleau s'arrête sur leur ligne. Une ligne sans contenu n'apparaît pas.
 */
export default function TambourProjet({
  logline,
  synopsis,
  mots = [],
  avis,
  videopitch,
  bandeAnnonce,
  langueProjet,
  personnages,
  personnageOuvert,
  equipe,
  porteur,
  moodboard,
  inspirations,
  admin,
  image,
  titre,
  titreBrut,
  reperes,
  tagline,
  couverture,
  bandeau,
}: {
  /** L'image du projet, en fond de toute la scène (adresse signée). */
  image: string | null;
  /** Le titre et la tagline, en haut quand le rouleau tourne. */
  titre: ReactNode;
  /** Le titre en texte simple : sa longueur règle la taille des lettres. */
  titreBrut: string;
  /** La ligne grise au-dessus du titre (genre, format…). */
  reperes?: ReactNode;
  tagline?: ReactNode;
  /** Le bas de la couverture (titre, repères, tagline, soleil, cœur). */
  couverture: ReactNode;
  /** Le ruban (« Sélectionné »…), sur la couverture seulement. */
  bandeau?: string | null;
  logline: string | null;
  synopsis: string | null;
  mots?: string[];
  avis: string | null;
  videopitch?: { fr: string | null; en: string | null; titre: string };
  bandeAnnonce?: string | null;
  langueProjet?: string | null;
  personnages: PersonnageCadre[];
  personnageOuvert?: string | null;
  equipe: MembreEquipe[];
  porteur: string;
  moodboard: string[];
  inspirations: Film[];
  admin?: { projetId: string } | null;
}) {
  const avecVideo = Boolean(bandeAnnonce || videopitch?.fr || videopitch?.en);
  const lignes = lignesDuTambour({
    logline: Boolean(logline || synopsis || avis),
    storypitch: avecVideo,
    personnages: personnages.length > 0,
    equipe: equipe.length > 0,
    moodboard: moodboard.length > 0,
    inspirations: inspirations.length > 0,
  });
  const n = lignes.length;
  const arrivee = personnages.find((c) => c.id === personnageOuvert) ?? null;
  const depart = Math.max(0, arrivee ? lignes.indexOf("Personnages") : 0);
  const [ici, setIci] = useState(depart);
  // On arrive sur la couverture ; glisser vers le haut (ou « ↓ Logline ») passe au rouleau.
  const [couv, setCouv] = useState(!arrivee);
  // Chaque retour sur la couverture refait rebondir la flèche.
  const [retours, setRetours] = useState(0);
  // Arrivée depuis une carte des Galaxies ou un avis de ComedyPitch : la
  // ligne des personnages, et la fiche de celui-là déjà ouverte.
  const [fiche, setFiche] = useState<Fiche | null>(arrivee ? { genre: "personnage", p: arrivee, x: "50%", y: "50%" } : null);
  const [ficheVue, setFicheVue] = useState(Boolean(arrivee));
  // La feuille de la logline, qui monte du bas quand on touche la ligne du milieu.
  const [feuille, setFeuille] = useState(false);
  // Le moodboard : la photo en cours, et la photo ouverte en grand.
  const [photo, setPhoto] = useState(0);
  const [zoom, setZoom] = useState<number | null>(null);
  const [couches, setCouches] = useState<{ id: number; src: string; sort: boolean; premier: boolean }[]>([]);
  const numero = useRef(0);

  const scene = useRef<HTMLElement | null>(null);
  const zone = useRef<HTMLDivElement | null>(null);
  const rangs = useRef<(HTMLDivElement | null)[]>([]);
  const retourFocus = useRef<HTMLElement | null>(null);

  const ligne: LigneTambour | undefined = lignes[ici];
  const dessus = Boolean(fiche) || feuille || zoom !== null;
  const mood = !couv && ligne === "Moodboard";
  // Le titre s'efface devant la vidéo, les orbites et le moodboard.
  const sansTitre = ligne !== undefined && ligne !== "Logline";

  /* ---------- Le rouleau ---------- */
  const pos = useRef(depart);
  const cible = useRef(depart);
  const tenu = useRef(false);
  const bouge = useRef(false);
  const y0 = useRef(0);
  const c0 = useRef(0);
  const iciRef = useRef(depart);

  useEffect(() => {
    if (n === 0) return;
    let id = 0;
    let fige = false;
    const dessine = () => {
      for (let k = 0; k < n; k++) {
        const el = rangs.current[k];
        if (!el) continue;
        const d = k - pos.current;
        const ad = Math.abs(d);
        el.style.transform = `translateY(${(d * PAS).toFixed(1)}px) rotateX(${(-d * 26).toFixed(1)}deg)`;
        el.style.opacity = Math.max(0, (ad < 0.5 ? 1 : 0.55) * (1 - ad * 0.3)).toFixed(2);
        el.style.filter = ad < 0.1 ? "none" : `blur(${Math.min(ad * 2, 5).toFixed(1)}px)`;
        el.style.pointerEvents = ad > 2.4 ? "none" : "";
      }
      const a = borne(Math.round(pos.current), 0, n - 1);
      if (a !== iciRef.current) {
        iciRef.current = a;
        setIci(a);
        // Le moodboard repart de sa première photo à chaque arrivée sur sa ligne.
        setPhoto(0);
      }
    };
    const boucle = () => {
      const ecart = cible.current - pos.current;
      if (Math.abs(ecart) > 0.0005 || tenu.current) {
        pos.current += ecart * (tenu.current ? 0.45 : 0.13);
        dessine();
        fige = false;
      } else if (!fige) {
        pos.current = cible.current;
        dessine();
        fige = true;
      }
      id = requestAnimationFrame(boucle);
    };
    dessine();
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, [n]);

  const versCouverture = useCallback(() => {
    cible.current = 0;
    setCouv(true);
    setRetours((r) => r + 1);
  }, []);
  /** Au-dessus de la première ligne : la couverture ; sinon, la ligne demandée. */
  const aller = useCallback(
    (k: number) => {
      if (k < 0) versCouverture();
      else cible.current = Math.min(n - 1, k);
    },
    [n, versCouverture],
  );
  /** Le rouleau lâché : il se cale sur une ligne — ou rend la main à la couverture, ou à la suite de la page. */
  const caler = useCallback(() => {
    if (cible.current < -0.3) return versCouverture();
    if (cible.current > n - 1 + 0.3) {
      const el = scene.current;
      if (el) window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().bottom - 80, behavior: "smooth" });
    }
    cible.current = borne(Math.round(cible.current), 0, n - 1);
  }, [n, versCouverture]);

  /* ---------- Les fiches en plein écran ---------- */
  const ouvrirFiche = (f: Fiche, el?: HTMLElement | null) => {
    retourFocus.current = el ?? null;
    setFiche(f);
    setFicheVue(false);
    requestAnimationFrame(() => requestAnimationFrame(() => setFicheVue(true)));
  };
  const fermerFiche = useCallback(() => {
    setFicheVue(false);
    setTimeout(() => setFiche(null), 450);
    retourFocus.current?.focus();
  }, []);
  const depuis = (el: HTMLElement) => {
    const b = el.getBoundingClientRect();
    return { x: `${b.left + b.width / 2}px`, y: `${b.top + b.height / 2}px` };
  };

  /** Toucher la ligne du milieu : la logline monte du bas, le moodboard s'ouvre en grand. */
  const ouvrir = (l: LigneTambour) => {
    if (l === "Logline") setFeuille(true);
    else if (l === "Moodboard") setZoom(photo);
  };

  useEffect(() => {
    if (arrivee) scene.current?.scrollIntoView({ block: "start" });
    // Une seule fois, à l'arrivée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Échap referme ce qui est ouvert par-dessus ; ← → feuillettent le moodboard en grand.
  useEffect(() => {
    if (!dessus) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (fiche) fermerFiche();
        setFeuille(false);
        setZoom(null);
      } else if (zoom !== null && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        setZoom((z) => (z === null ? z : (z + (e.key === "ArrowRight" ? 1 : -1) + moodboard.length) % moodboard.length));
      }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [dessus, fiche, zoom, fermerFiche, moodboard.length]);

  // La molette : depuis la couverture, elle passe au rouleau ; sur le
  // rouleau, elle le fait tourner. Après la dernière ligne, la page défile
  // normalement vers la suite.
  useEffect(() => {
    const el = scene.current;
    if (!el || n === 0) return;
    let verrou = 0;
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    const molette = (e: WheelEvent) => {
      if (dessus) return;
      const bas = e.deltaY > 0;
      if (couv && !bas) return;
      if (!couv && bas && cible.current >= n - 1) return;
      if (el.getBoundingClientRect().top < -40) return;
      e.preventDefault();
      const maintenant = Date.now();
      if (couv) {
        if (Math.abs(e.deltaY) < 4) return;
        verrou = maintenant + 600;
        setCouv(false);
        return;
      }
      // L'élan d'un pavé tactile ne doit pas emporter le rouleau juste après la couverture.
      if (maintenant < verrou) return;
      cible.current = borne(cible.current + e.deltaY / 300, -0.45, n - 1);
      clearTimeout(minuteur);
      minuteur = setTimeout(caler, 180);
    };
    el.addEventListener("wheel", molette, { passive: false });
    return () => {
      el.removeEventListener("wheel", molette);
      clearTimeout(minuteur);
    };
  }, [couv, n, dessus, caler]);

  // Les flèches du clavier : ↓ quitte la couverture, puis ↑ ↓ tournent le rouleau.
  useEffect(() => {
    if (n === 0 || dessus) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      if (window.scrollY > 40) return;
      const de = e.target as HTMLElement | null;
      if (de && /^(INPUT|TEXTAREA|SELECT)$/.test(de.tagName)) return;
      const bas = e.key === "ArrowDown";
      if (couv) {
        if (!bas) return;
        e.preventDefault();
        setCouv(false);
        return;
      }
      if (bas && cible.current >= n - 1) return;
      e.preventDefault();
      aller(Math.round(cible.current) + (bas ? 1 : -1));
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [couv, n, dessus, aller]);

  // La taille des orbites suit la place libre au-dessus du rouleau.
  const [echelle, setEchelle] = useState(1);
  useEffect(() => {
    const el = zone.current;
    if (!el) return;
    const mesure = () => setEchelle(borne(Math.min(el.clientHeight / 350, el.clientWidth / 336), 0.6, 1.3));
    mesure();
    const ro = new ResizeObserver(mesure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [n]);

  /* ---------- Le moodboard : il défile seul, en fond ---------- */
  useEffect(() => {
    if (!mood || zoom !== null || moodboard.length < 2) return;
    const id = setInterval(() => setPhoto((p) => (p + 1) % moodboard.length), 3000);
    return () => clearInterval(id);
  }, [mood, zoom, moodboard.length]);
  // Chaque photo arrive sous la précédente, qui rétrécit et la découvre.
  useEffect(() => {
    if (mood && moodboard[photo]) {
      const id = ++numero.current;
      setCouches((c) => [{ id, src: moodboard[photo], sort: false, premier: c.length === 0 }, ...c.map((x) => ({ ...x, sort: true }))]);
    } else {
      setCouches((c) => c.map((x) => ({ ...x, sort: true })));
    }
    const t = setTimeout(() => setCouches((c) => c.filter((x) => !x.sort)), 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, photo]);

  /* ---------- Le doigt sur la scène ---------- */
  const yCouv = useRef<number | null>(null);
  const yRetour = useRef<number | null>(null);
  const appui = (e: React.PointerEvent<HTMLElement>) => {
    if (dessus) return;
    // La scène a déjà défilé vers la suite de la page : un geste vers le bas y ramène.
    if (e.currentTarget.getBoundingClientRect().top < -40) {
      yRetour.current = e.clientY;
      return;
    }
    if (couv) {
      yCouv.current = e.clientY;
      return;
    }
    if ((e.target as HTMLElement).closest("button, a, iframe, [data-libre]")) return;
    tenu.current = true;
    bouge.current = false;
    y0.current = e.clientY;
    c0.current = cible.current;
  };
  const glisse = (e: React.PointerEvent) => {
    if (!tenu.current) return;
    const d = y0.current - e.clientY;
    if (Math.abs(d) > 6) bouge.current = true;
    if (bouge.current) cible.current = borne(c0.current + d / 110, -0.45, n - 1 + 0.45);
  };
  const lache = (e: React.PointerEvent) => {
    if (yRetour.current !== null) {
      const d = e.clientY - yRetour.current;
      yRetour.current = null;
      if (d > 24) scene.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      return;
    }
    if (yCouv.current !== null) {
      const d = e.clientY - yCouv.current;
      yCouv.current = null;
      if (couv && d < -24 && n > 0) setCouv(false);
      return;
    }
    if (!tenu.current) return;
    tenu.current = false;
    caler();
    setTimeout(() => {
      bouge.current = false;
    }, 0);
  };

  const deuxLangues = Boolean(videopitch?.fr && videopitch?.en);
  const anglophone = Boolean(langueProjet && langueProjet !== "fr");
  const vpSecond = videopitch ? ((anglophone ? (videopitch.en ?? videopitch.fr) : (videopitch.fr ?? videopitch.en)) ?? null) : null;

  // La petite ligne sous le rouleau : ce que contient la ligne en cours.
  const legende = (() => {
    const pluriel = (k: number, un: string, plusieurs: string) => `${k} ${k > 1 ? plusieurs : un}`;
    if (ligne === "Logline") return "L'histoire en quelques lignes";
    if (ligne === "StoryPitch") return "La vidéo de l'auteur";
    if (ligne === "Personnages") {
      const p = Math.min(5, personnages.filter((x) => x.principal).length);
      const s = Math.min(5, personnages.filter((x) => !x.principal).length);
      return [p > 0 && pluriel(p, "principal", "principaux"), s > 0 && pluriel(s, "secondaire", "secondaires")].filter(Boolean).join(", ");
    }
    if (ligne === "Mon équipe") {
      const k = equipe.filter((m) => m.cle !== porteur && !m.enAttente).length;
      return k > 0 ? `Le porteur et ${pluriel(k, "talent", "talents")}` : "";
    }
    if (ligne === "Moodboard") return pluriel(moodboard.length, "photo", "photos");
    if (ligne === "Inspirations") return pluriel(inspirations.length, "film", "films");
    return "";
  })();
  const deuxChiffres = (k: number) => String(k).padStart(2, "0");

  const classeFond = couv ? styles.fondCouv : ligne === "Logline" ? "" : styles.fondSombre;
  const classeTitre = titreBrut.length > 34 ? styles.titreLong : titreBrut.length > 16 ? styles.titreMoyen : "";

  return (
    <section
      ref={scene}
      className={[styles.scene, couv ? styles.surCouv : "", mood ? styles.clair : ""].join(" ")}
      onPointerDown={appui}
      onPointerMove={glisse}
      onPointerUp={lache}
      onPointerCancel={lache}
      onPointerLeave={lache}
    >
      <span id="suite" className={styles.ancre} />
      <span id="personnages" className={styles.ancre} />
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className={`${styles.fond} ${classeFond}`} draggable={false} />
      ) : (
        <div className={`${styles.fond} ${styles.sansImage}`} />
      )}
      {/* Les photos du moodboard : chacune entière, sur son propre fond flouté. */}
      {couches.map((c) => (
        <div key={c.id} className={`${styles.photoM} ${c.sort ? styles.sort : ""} ${c.premier && !c.sort ? styles.entre : ""}`}>
          <i style={{ backgroundImage: `url(${c.src})` }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={c.src} alt="" draggable={false} />
        </div>
      ))}
      <div className={`${styles.voile} ${styles.voileCouv}`} />
      <div className={`${styles.voile} ${styles.voileRouleau}`} />
      {couv && <Bandeau valeur={bandeau ?? null} grand />}

      <div className={styles.couv} inert={!couv}>
        {couverture}
      </div>
      {couv && n > 0 && (
        <button key={retours} type="button" className={styles.suite} onClick={() => setCouv(false)}>
          <span className={styles.flecheSuite} aria-hidden="true">↓</span> {lignes[0]}
        </button>
      )}

      {n > 0 && (
        <div className={styles.vue} inert={couv}>
          {mood && moodboard.length > 1 && (
            <>
              <div className={`${styles.barres} ${zoom !== null ? styles.pause : ""}`} aria-hidden="true">
                {moodboard.map((_, k) => (
                  <span key={k < photo ? `p${k}` : k === photo ? `e${k}-${photo}` : `a${k}`} className={k < photo ? styles.passe : k === photo ? styles.encours : ""}>
                    <b />
                  </span>
                ))}
              </div>
              <span className={styles.comptePhotos}>
                {photo + 1} / {moodboard.length}
              </span>
            </>
          )}

          <div ref={zone} className={styles.zone} style={{ "--ech": echelle } as CSSProperties}>
            <div className={`${styles.haut} ${sansTitre ? styles.cache : ""}`}>
              {reperes && <p className={styles.reperes}>{reperes}</p>}
              <p className={`${styles.titreHaut} ${classeTitre}`}>{titre}</p>
              {tagline && <p className={styles.tagHaut}>{tagline}</p>}
            </div>
            {ligne && ligne !== "Logline" && ligne !== "Moodboard" && (
              <div key={ligne} className={styles.visuel}>
                {ligne === "StoryPitch" && <StoryPitch videopitch={videopitch} bandeAnnonce={bandeAnnonce} vpSecond={vpSecond} deuxLangues={deuxLangues} />}
                {ligne === "Personnages" && (
                  <div className={styles.echelle}>
                    <OrbitePersonnages
                      personnages={personnages}
                      arret={dessus}
                      ouvrir={(p, el) => ouvrirFiche({ genre: "personnage", p, ...depuis(el) }, el)}
                    />
                  </div>
                )}
                {ligne === "Mon équipe" && (
                  <div className={styles.echelle}>
                    <OrbiteEquipe
                      equipe={equipe}
                      porteur={porteur}
                      arret={dessus}
                      toucher={(m, el) => ouvrirFiche({ genre: "membre", m, ...depuis(el) }, el)}
                    />
                  </div>
                )}
                {ligne === "Inspirations" && (
                  <div className={styles.echelle}>
                    <OrbiteFilms
                      films={inspirations}
                      image={image}
                      arret={dessus}
                      ouvrir={(f, el) => ouvrirFiche({ genre: "film", f, ...depuis(el) }, el)}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div
            className={styles.tambour}
            role="listbox"
            aria-label="Contenu du projet"
            aria-activedescendant={`rang-${ici}`}
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && ligne) {
                e.preventDefault();
                ouvrir(ligne);
              }
            }}
          >
            <div className={styles.fenetre} />
            {lignes.map((l, k) => (
              <div
                key={l}
                ref={(el) => {
                  rangs.current[k] = el;
                }}
                id={`rang-${k}`}
                role="option"
                aria-selected={k === ici}
                className={styles.rang}
                onClick={() => {
                  if (bouge.current) return;
                  if (k === borne(Math.round(pos.current), 0, n - 1)) ouvrir(l);
                  else aller(k);
                }}
              >
                {l}
              </div>
            ))}
          </div>
          <p className={styles.legende}>{legende}</p>
          <div className={styles.bas}>
            <span className={styles.compte}>
              {deuxChiffres(ici + 1)} <span>/ {deuxChiffres(n)}</span>
            </span>
            <div>
              <button type="button" className={styles.rondFleche} onClick={() => aller(Math.round(cible.current) - 1)} aria-label="Ligne précédente">
                ↑
              </button>
              <button
                type="button"
                className={styles.rondFleche}
                onClick={() => aller(Math.round(cible.current) + 1)}
                aria-label="Ligne suivante"
                disabled={ici >= n - 1}
              >
                ↓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* La logline, sur une feuille qui monte du bas. */}
      <div className={`${styles.feuille} ${feuille ? styles.ouverte : ""}`} inert={!feuille} data-libre role="dialog" aria-label="Logline">
        <button type="button" className={styles.croixFeuille} onClick={() => setFeuille(false)} aria-label="Fermer">
          ×
        </button>
        <h2>Logline</h2>
        {logline && (
          <p>
            <Surligne texte={logline} mots={mots} />
          </p>
        )}
        {synopsis && (
          <p>
            <Surligne texte={synopsis} mots={mots} />
          </p>
        )}
        {/* L'« Avis WeFilmGood » d'un projet labellisé : la phrase d'encouragement des lecteurs. */}
        {avis && (
          <figure className={styles.avis}>
            <blockquote>{avis}</blockquote>
            <figcaption>Avis WeFilmGood</figcaption>
          </figure>
        )}
      </div>

      {/* Une photo du moodboard en grand. */}
      {zoom !== null && (
        <div className={styles.zoom} role="dialog" aria-modal="true" aria-label="Moodboard" data-libre>
          <button type="button" className={styles.croix} onClick={() => setZoom(null)} aria-label="Fermer" autoFocus>
            ×
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={moodboard[zoom]} alt="" />
          {moodboard.length > 1 && (
            <>
              <button
                type="button"
                className={`${styles.rondFleche} ${styles.zoomAvant}`}
                onClick={() => setZoom((zoom - 1 + moodboard.length) % moodboard.length)}
                aria-label="Photo précédente"
              >
                ‹
              </button>
              <button
                type="button"
                className={`${styles.rondFleche} ${styles.zoomApres}`}
                onClick={() => setZoom((zoom + 1) % moodboard.length)}
                aria-label="Photo suivante"
              >
                ›
              </button>
              <p className={styles.zoomCompte}>
                {zoom + 1} / {moodboard.length}
              </p>
            </>
          )}
        </div>
      )}

      {fiche && (
        <div
          className={`${styles.plein} ${ficheVue ? styles.vu : ""}`}
          style={{ "--x": fiche.x, "--y": fiche.y } as CSSProperties}
          role="dialog"
          aria-modal="true"
          aria-label={fiche.genre === "personnage" ? fiche.p.nom : fiche.genre === "membre" ? fiche.m.nom : fiche.f.titre}
          data-libre
        >
          <button type="button" className={styles.croix} onClick={fermerFiche} aria-label="Fermer" autoFocus>
            ×
          </button>
          {fiche.genre === "personnage" && (
            <>
              <div className={`${styles.hero} ${fiche.p.portrait ? "" : styles.heroVide}`} data-l={initiale(fiche.p.nom)}>
                {fiche.p.portrait && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={fiche.p.portrait} alt="" style={{ objectPosition: fiche.p.cadrage }} />
                )}
                <h2 className={styles.nomPlein}>{fiche.p.nom}</h2>
                {fiche.p.infos && <p className={styles.typePlein}>{fiche.p.infos}</p>}
              </div>
              <div className={styles.textePlein}>
                {fiche.p.proposee && <p className={styles.propose}>Proposée par WeFilmGood</p>}
                {fiche.p.bio && <p className={styles.bio}>{fiche.p.bio}</p>}
                {fiche.p.comedypitch && <BlocComedyPitch comedypitch={fiche.p.comedypitch} />}
                {/* Raccourci de l'administration (30/10, Sarah). */}
                {admin && (
                  <p className={styles.admin}>
                    <Link href={`/projet/${admin.projetId}/personnages#perso-${fiche.p.id}`}>Modifier ce personnage (photo, cadrage, texte)</Link>
                  </p>
                )}
              </div>
            </>
          )}
          {fiche.genre === "membre" && (
            <>
              <div className={`${styles.hero} ${fiche.m.photo ? "" : styles.heroVide}`} data-l={initiale(fiche.m.nom)}>
                {fiche.m.photo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={fiche.m.photo} alt="" style={{ objectPosition: "50% 25%" }} />
                )}
                <h2 className={styles.nomPlein}>{fiche.m.nom}</h2>
                {fiche.m.role && <p className={styles.typePlein}>{fiche.m.role}</p>}
              </div>
              <div className={styles.textePlein}>
                <LignesMembre m={fiche.m} />
                <p className={styles.bio}>{fiche.m.bio || "Ce membre n'a pas encore rédigé sa biographie."}</p>
                {fiche.m.site && (
                  <p className={styles.bio}>
                    <a href={fiche.m.site} target="_blank" rel="noopener noreferrer">
                      Son site
                    </a>
                  </p>
                )}
                {admin && fiche.m.profileId && (
                  <form action={prendreLaPlace} className={styles.admin}>
                    <input type="hidden" name="profile_id" value={fiche.m.profileId} />
                    <input type="hidden" name="retour" value={`/projet/${admin.projetId}`} />
                    <button type="submit">Se mettre à sa place</button>
                  </form>
                )}
              </div>
            </>
          )}
          {fiche.genre === "film" && (
            <div className={`${styles.hero} ${styles.heroVide}`} data-l={initiale(fiche.f.titre)}>
              <h2 className={`${styles.nomPlein} ${fiche.f.titre.length > 18 ? styles.nomLong : ""}`}>{fiche.f.titre}</h2>
              <p className={styles.typePlein}>{[fiche.f.annee, fiche.f.realisateur].filter(Boolean).join(" · ")}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** La ligne « StoryPitch » : la vidéo entière, qui part toute seule, son coupé ; FR | ENG, ou bande-annonce | StoryPitch pour un film tourné. */
function StoryPitch({
  videopitch,
  bandeAnnonce,
  vpSecond,
  deuxLangues,
}: {
  videopitch?: { fr: string | null; en: string | null; titre: string };
  bandeAnnonce?: string | null;
  vpSecond: string | null;
  deuxLangues: boolean;
}) {
  const [langue, setLangue] = useState<"fr" | "en">(videopitch?.fr ? "fr" : "en");
  const [voirBA, setVoirBA] = useState(true);
  const ba = Boolean(bandeAnnonce) && (voirBA || !vpSecond);
  return (
    <div className={styles.video} data-libre>
      {bandeAnnonce ? (
        <VideopitchLecteur fr={vpSecond} en={null} titre={videopitch?.titre ?? ""} lien={ba ? bandeAnnonce : null} auto={!ba} />
      ) : (
        videopitch && <VideopitchLecteur fr={videopitch.fr} en={videopitch.en} titre={videopitch.titre} langue={deuxLangues ? langue : undefined} auto />
      )}
      {bandeAnnonce && vpSecond && (
        <div className={styles.choixVideo} role="group" aria-label="Vidéo">
          <button type="button" aria-pressed={ba} onClick={() => setVoirBA(true)}>
            Bande-annonce
          </button>
          <button type="button" aria-pressed={!ba} onClick={() => setVoirBA(false)}>
            StoryPitch
          </button>
        </div>
      )}
      {!bandeAnnonce && deuxLangues && (
        <div className={styles.choixVideo} role="group" aria-label="Langue du StoryPitch">
          <button type="button" aria-pressed={langue === "fr"} onClick={() => setLangue("fr")}>
            FR
          </button>
          <button type="button" aria-pressed={langue === "en"} onClick={() => setLangue("en")}>
            ENG
          </button>
        </div>
      )}
    </div>
  );
}
