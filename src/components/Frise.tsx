"use client";

import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import form from "./form.module.css";
import styles from "./Frise.module.css";

/*
 * La frise horizontale (22/10/2026), d'après « Timeline » de Hyperiux
 * Vault (GSAP + ScrollTrigger + SplitText), réécrite sans Tailwind. On
 * descend dans la page : le panneau reste collé à l'écran et la frise
 * glisse vers la gauche ; à mesure, la ligne rouge s'étire, chaque étape
 * plante sa tige, son point, et son texte monte ligne par ligne.
 *
 * Deux usages : les appels à projets (FriseAppels, fond clair) et
 * « Notre histoire » (fond noir). La frise lit les couleurs de la page.
 *
 * Qui a demandé moins d'animations (prefers-reduced-motion) voit la frise
 * posée telle quelle, à faire défiler du doigt ou à la molette.
 */

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, SplitText);
}

export type PhotoFrise = { vignette: string; grand: string; alt: string; ordre?: number };

export type EtapeFrise = {
  id: string;
  /** L'image de l'étape : un logo rond, un logo large sur carte blanche,
      ou une affiche (portrait). */
  visuel?: { src: string; alt: string; forme?: "rond" | "carte" | "affiche" };
  /** Petit mot en capitales rouges au-dessus du titre (« Date limite »). */
  etiquette?: string;
  /** En gros : une date, une année. */
  titre: string;
  /** Le détail, en lignes (festival, format, phrase…). */
  detail?: ReactNode;
  /** Les photos de l'année (« Notre histoire ») : trois tirages dépassent
      derrière le visuel, une pastille donne leur nombre, et un clic ouvre
      l'album de l'année, rangé par événement (alt = l'événement). Sarah,
      13/12/2026. Avant, une rangée de petites vignettes : étiquette git
      « notre-histoire-avant-pile ». */
  photos?: PhotoFrise[];
  /** Avec des photos : le clic sur la pile mène à cette page au lieu
      d'ouvrir l'album, et la pastille du nombre disparaît (Sarah,
      15/12/2026 : « je ne pense pas qu'il soit utile d'ouvrir une page pour
      ces quelques photos. Mieux vaut la page avec toutes les photos et les
      auteurs sélectionnés »). */
  hrefPile?: string;
  /** true pour une étape passée, en retrait (gris). */
  passe?: boolean;
  /** Une petite règle des douze mois sous le titre : chaque nom est posé
      sous son mois, et seuls ces mois-là sont nommés (Sarah, 23/10). */
  calendrier?: {
    mois: number;
    libelleMois: string;
    nom: string;
    href?: string;
    /** true : au-dessus de la règle (Cannes). */
    dessus?: boolean;
    /** Le logo, à la place du nom ; le nom s'affiche au survol. */
    logo?: string;
    /** true : logo rond ; sinon posé sur une petite carte blanche. */
    logoRond?: boolean;
    /** true : logo blanc, affiché sans carte (Valence). */
    logoClair?: boolean;
    /** De petites lignes sous le logo ou le nom (« Sélectionnés »,
        « 161 photos »), chacune avec son lien. */
    mentions?: { texte: string; href?: string }[];
  }[];
};

export type FeuilleFrise = { libelle: string; contenu: ReactNode };

/** Les photos rangées par événement, dans l'ordre où elles ont été prises. */
function parEvenement(photos: PhotoFrise[]) {
  const groupes = new Map<string, PhotoFrise[]>();
  for (const ph of [...photos].sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0))) {
    const g = groupes.get(ph.alt);
    if (g) g.push(ph);
    else groupes.set(ph.alt, [ph]);
  }
  return [...groupes.entries()];
}

const REQUETE_MOINS_D_ANIMATIONS = "(prefers-reduced-motion: reduce)";

function ecouterMoinsDAnimations(rappel: () => void) {
  if (typeof window === "undefined") return () => {};
  const liste = window.matchMedia(REQUETE_MOINS_D_ANIMATIONS);
  liste.addEventListener("change", rappel);
  return () => liste.removeEventListener("change", rappel);
}

function lireMoinsDAnimations() {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.(REQUETE_MOINS_D_ANIMATIONS)?.matches ?? false;
}

function useMoinsDAnimations() {
  return useSyncExternalStore(
    ecouterMoinsDAnimations,
    lireMoinsDAnimations,
    () => false,
  );
}

/*
 * La règle des douze mois d'une année : une graduation par mois, un point
 * rouge aux mois où il se passe quelque chose, et le mois puis le logo
 * (le nom au survol) ou le nom au-dessus ou au-dessous de la règle (Cannes au-dessus, Sarah, 23/10).
 * Deux noms trop proches du même côté (janvier et février) se rangent sur
 * deux étages pour ne pas se chevaucher.
 */
function Calendrier({
  entrees,
}: {
  entrees: NonNullable<EtapeFrise["calendrier"]>;
}) {
  type Entree = (typeof entrees)[number];
  // Les festivals d'un même mois, du même côté, partagent un seul nom de
  // mois et se posent côte à côte (Série Mania et Valence en avril 2018,
  // Sarah, 23/10).
  const ranger = (liste: Entree[]) => {
    const groupes: { mois: number; libelleMois: string; membres: Entree[] }[] = [];
    for (const e of [...liste].sort((x, y) => x.mois - y.mois)) {
      const g = groupes.find((x) => x.mois === e.mois);
      if (g) g.membres.push(e);
      else groupes.push({ mois: e.mois, libelleMois: e.libelleMois, membres: [e] });
    }
    const derniers: number[] = [];
    const placees = groupes.map((g) => {
      // Un logo est plus étroit qu'un nom : deux mois d'écart suffisent
      // (un de plus par logo voisin).
      const ecart = g.membres.every((m) => m.logo) ? 1 + g.membres.length : 4;
      let etage = derniers.findIndex((m) => g.mois - m >= ecart);
      if (etage === -1) etage = derniers.length;
      derniers[etage] = g.mois;
      return { ...g, etage };
    });
    return { placees, etages: derniers.length };
  };
  const dessus = ranger(entrees.filter((e) => e.dessus));
  const dessous = ranger(entrees.filter((e) => !e.dessus));
  const ancrage = (mois: number) =>
    mois <= 3 ? styles.calGauche : mois >= 10 ? styles.calDroite : styles.calCentre;

  const visuel = (e: Entree) =>
    e.logo ? (
      // Le logo seul ; le nom en bulle au survol (Sarah, 23/10 : le clic
      // ouvre la liste, où le nom est écrit en entier).
      <a key={e.nom} href={e.href} className={styles.calLogoLien} aria-label={e.nom}>
        <img
          src={e.logo}
          alt=""
          className={`${styles.calLogo} ${e.logoRond ? styles.calLogoRond : e.logoClair ? styles.calLogoClair : styles.calLogoCarte}`}
          draggable={false}
        />
        <span className={styles.calBulle} aria-hidden="true">
          {e.nom}
        </span>
      </a>
    ) : e.href ? (
      <a key={e.nom} href={e.href} className={styles.calNom}>
        {e.nom}
      </a>
    ) : (
      <span key={e.nom} className={styles.calNom}>
        {e.nom}
      </span>
    );

  // Avec des mentions : le logo, puis ses petites lignes dessous.
  const membre = (e: Entree) =>
    e.mentions && e.mentions.length > 0 ? (
      <span key={e.nom} className={styles.calMembre}>
        {visuel(e)}
        {e.mentions.map((m) =>
          m.href ? (
            <a key={m.texte} href={m.href} className={styles.calMention}>
              {m.texte}
            </a>
          ) : (
            <span key={m.texte} className={styles.calMention}>
              {m.texte}
            </span>
          ),
        )}
      </span>
    ) : (
      visuel(e)
    );

  const noms = (cote: ReturnType<typeof ranger>, enHaut: boolean) =>
    cote.placees.length > 0 && (
      <ul
        className={`${styles.calNoms} ${enHaut ? styles.calDessus : styles.calDessous} ${cote.placees.some((g) => g.membres.some((m) => m.mentions?.length)) ? styles.calAvecMentions : ""}`}
        style={{ "--etages": cote.etages } as CSSProperties}
      >
        {cote.placees.map((g) => {
          const style = {
            left: `${((g.mois - 0.5) / 12) * 100}%`,
            "--etage": g.etage,
          } as CSSProperties;
          return (
            <li key={g.mois} className={styles.calEntree} style={style}>
              <span className={`${styles.calTexte} ${ancrage(g.mois)}`}>
                <span className={styles.calMois}>{g.libelleMois}</span>
                <span className={styles.calMembres}>{g.membres.map(membre)}</span>
              </span>
            </li>
          );
        })}
      </ul>
    );

  return (
    <div className={styles.calendrier}>
      {noms(dessus, true)}
      <div className={styles.calRegle} aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <span
            key={i}
            className={styles.calGraduation}
            style={{ left: `${((i + 0.5) / 12) * 100}%` }}
          />
        ))}
        {entrees.map((e) => (
          <span
            key={`p-${e.mois}-${e.nom}`}
            className={styles.calPoint}
            style={{ left: `${((e.mois - 0.5) / 12) * 100}%` }}
          />
        ))}
      </div>
      {noms(dessous, false)}
    </div>
  );
}

export default function Frise({
  etapes,
  titre,
  periode,
  image,
  imageAlt,
  imagePaysage = false,
  feuilles = [],
}: {
  etapes: EtapeFrise[];
  titre: string;
  /** Sous le titre, en gris (« 2026 — 2027 »). */
  periode?: string;
  /** La grande image à gauche de la frise. */
  image: string;
  imageAlt: string;
  /** Image de projet : cadre 16/9 au lieu du cadre portrait. */
  imagePaysage?: boolean;
  /** Un bouton par feuille : son libellé, et le texte qu'il ouvre
      par-dessus la page (le texte de l'appel, les lecteurs…). */
  feuilles?: FeuilleFrise[];
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const pisteRef = useRef<HTMLDivElement>(null);
  const ligneRef = useRef<HTMLDivElement>(null);
  const ligneCentraleRef = useRef<HTMLDivElement>(null);
  const dialogsRef = useRef<(HTMLDialogElement | null)[]>([]);
  const grandeRef = useRef<HTMLDialogElement>(null);
  // L'affiche ouverte en grand (Sarah, 22/10 : « les affiches peuvent être
  // cliquables pour être affichées en grand »).
  const [grande, setGrande] = useState<{ src: string; alt: string } | null>(null);
  // Les photos de l'année ouverte en grand, pour passer de l'une à l'autre.
  const [serie, setSerie] = useState<{ photos: { grand: string; alt: string }[]; i: number } | null>(null);
  // L'album de l'année, ouvert par-dessus la frise : en le fermant, on
  // retrouve la frise à la même année.
  const albumRef = useRef<HTMLDialogElement>(null);
  const [album, setAlbum] = useState<EtapeFrise | null>(null);
  const statique = useMoinsDAnimations();

  // Sans souris (téléphone), les tirages s'écartent d'eux-mêmes quand la
  // pile arrive au milieu de l'écran.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || !window.matchMedia("(hover: none)").matches) return;
    const io = new IntersectionObserver(
      (entrees) => entrees.forEach((e) => e.target.classList.toggle(styles.pileOuverte, e.isIntersecting)),
      { rootMargin: "0px -25% 0px -15%", threshold: 0.6 },
    );
    section.querySelectorAll(`.${styles.pile}`).forEach((p) => io.observe(p));
    return () => io.disconnect();
  }, [etapes.length]);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const piste = pisteRef.current;
    const ligne = ligneRef.current;
    const ligneCentrale = ligneCentraleRef.current;
    if (!section || !piste || !ligne || !ligneCentrale) return;

    if (statique) return;

    const ctx = gsap.context(() => {
      // De combien la frise doit glisser pour montrer sa fin, avec un peu
      // d'air à droite.
      const distance = () =>
        Math.max(0, piste.scrollWidth - window.innerWidth + window.innerWidth * 0.04);
      // La ligne va de son point de départ au point de la dernière étape :
      // mesurée à l'écran plutôt que déduite de la largeur de la zone, que
      // le navigateur de Sarah rendait trop courte (22/10).
      const poserLigne = () => {
        const points = section.querySelectorAll<HTMLElement>(`.${styles.point}`);
        const dernier = points[points.length - 1];
        if (!dernier) return;
        const r = dernier.getBoundingClientRect();
        const depart = ligneCentrale.getBoundingClientRect().left;
        ligneCentrale.style.width = `${r.left + r.width / 2 - depart}px`;
      };
      // La section est aussi haute que le chemin à parcourir : le panneau
      // reste collé pendant toute la glissade.
      const poserHauteur = () => {
        poserLigne();
        section.style.height = `${window.innerHeight + distance()}px`;
      };
      poserHauteur();

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
          invalidateOnRefresh: true,
          onRefreshInit: poserHauteur,
        },
      });

      tl.fromTo(piste, { x: 0 }, { x: () => -distance(), duration: 1 }, 0);
      // La ligne court plus vite que la piste : dessinée en entier à
      // mi-parcours, elle précède toujours les étapes qui arrivent (Sarah,
      // 22/10 : « la ligne s'arrête trop tôt »).
      tl.fromTo(ligne, { scaleX: 0 }, { scaleX: 1, duration: 0.43 }, 0.02);

      const colonnes = gsap.utils.toArray<HTMLElement>(`.${styles.colonne}`);
      const decoupes: SplitText[] = [];
      const d = distance();
      const vw = window.innerWidth;
      // Chaque étape se révèle sur une trentaine de pour cent d'écran de
      // glissade, quel que soit le nombre d'étapes (trois appels ou
      // quinze années).
      const duree = d === 0 ? 0.25 : gsap.utils.clamp(0.06, 0.25, (vw * 0.3) / d);

      colonnes.forEach((colonne) => {
        const tige = colonne.querySelector<HTMLElement>(`.${styles.tige}`);
        const point = colonne.querySelector<HTMLElement>(`.${styles.point}`);
        const date = colonne.querySelector<HTMLElement>(`.${styles.date}`);
        const detail = colonne.querySelector<HTMLElement>(`.${styles.detail}`);
        const logo = colonne.querySelector<HTMLElement>(`.${styles.pile}, .${styles.logo}`);
        const calendrier = colonne.querySelector<HTMLElement>(`.${styles.calendrier}`);
        if (!tige || !point || !date) return;

        const enHaut = colonne.classList.contains(styles.haut);
        gsap.set(tige, {
          scaleY: 0,
          transformOrigin: enHaut ? "bottom center" : "top center",
        });
        gsap.set(point, { scale: 0 });
        if (logo) gsap.set(logo, { scale: 0.6, autoAlpha: 0 });
        if (calendrier) gsap.set(calendrier, { autoAlpha: 0, y: 12 });

        const dateDecoupee = new SplitText(date, { type: "lines", mask: "lines" });
        const detailDecoupe = detail
          ? new SplitText(detail, { type: "lines", mask: "lines" })
          : null;
        decoupes.push(dateDecoupee);
        if (detailDecoupe) decoupes.push(detailDecoupe);

        // Le moment où la colonne entre dans l'écran (à 85 % de sa
        // largeur), en fraction du chemin ; la première se révèle dès les
        // premiers tours de molette, la dernière avant la fin.
        const xPiste = Number(gsap.getProperty(piste, "x")) || 0;
        const x = colonne.getBoundingClientRect().left - xPiste;
        const debut =
          d === 0 ? 0.02 : gsap.utils.clamp(0.02, 1 - duree, (x - vw * 0.85) / d);

        tl.to(tige, { scaleY: 1, duration: duree * 0.4 }, debut)
          .to(point, { scale: 1, duration: duree * 0.4 }, debut);
        if (logo) {
          tl.to(
            logo,
            { scale: 1, autoAlpha: 1, duration: duree * 0.5, ease: "back.out(1.6)" },
            debut + duree * 0.1,
          );
        }
        tl.fromTo(
          dateDecoupee.lines,
          { y: "110%" },
          { y: "0%", duration: duree * 0.6, stagger: 0.02, ease: "power2.out" },
          debut + duree * 0.15,
        );
        if (detailDecoupe) {
          tl.fromTo(
            detailDecoupe.lines,
            { y: "110%" },
            { y: "0%", duration: duree * 0.6, stagger: 0.02, ease: "power2.out" },
            debut + duree * 0.25,
          );
        }
        if (calendrier) {
          tl.to(
            calendrier,
            { autoAlpha: 1, y: 0, duration: duree * 0.6, ease: "power2.out" },
            debut + duree * 0.25,
          );
        }
      });

      // Les polices arrivent après le premier rendu : on remesure une fois
      // la page posée.
      const id = window.setTimeout(() => ScrollTrigger.refresh(), 300);
      return () => {
        window.clearTimeout(id);
        decoupes.forEach((s) => s.revert());
      };
    }, section);

    return () => ctx.revert();
  }, [etapes.length, statique]);

  const ouvrir = (i: number) => dialogsRef.current[i]?.showModal();
  const fermer = (i: number) => dialogsRef.current[i]?.close();
  const agrandir = (visuel: { src: string; alt: string }) => {
    setGrande(visuel);
    grandeRef.current?.showModal();
  };
  const refermerGrande = () => grandeRef.current?.close();
  const ouvrirAlbum = (etape: EtapeFrise) => {
    setAlbum(etape);
    albumRef.current?.showModal();
    albumRef.current?.scrollTo(0, 0);
  };
  const ouvrirSerie = (photos: { grand: string; alt: string }[], i: number) => {
    setSerie({ photos, i });
    setGrande({ src: photos[i].grand, alt: photos[i].alt });
    grandeRef.current?.showModal();
  };
  const avancer = (pas: number) => {
    if (!serie) return;
    const i = (serie.i + pas + serie.photos.length) % serie.photos.length;
    setSerie({ ...serie, i });
    setGrande({ src: serie.photos[i].grand, alt: serie.photos[i].alt });
  };

  const classeVisuel = (forme?: "rond" | "carte" | "affiche") =>
    forme === "carte"
      ? `${styles.logo} ${styles.logoCarte}`
      : forme === "affiche"
        ? `${styles.logo} ${styles.affiche}`
        : styles.logo;

  return (
    <>
      <section
        ref={sectionRef}
        className={`${styles.section} ${statique ? styles.statique : ""}`}
        style={{ "--n": etapes.length } as CSSProperties}
        aria-label={titre}
      >
        <div className={styles.panneau}>
          <div ref={pisteRef} className={styles.piste}>
            <div className={`${styles.image} ${imagePaysage ? styles.imagePaysage : ""}`}>
              <img src={image} alt={imageAlt} draggable={false} />
            </div>

            <div className={styles.zone}>
              <div
                ref={ligneCentraleRef}
                className={styles.ligneCentrale}
                aria-hidden="true"
              >
                <span className={styles.bout} />
                <div ref={ligneRef} className={styles.ligne} />
              </div>

              <div className={styles.entete}>
                <h1 className={styles.titre}>{titre}</h1>
                <div className={styles.sousEntete}>
                  {periode && <p className={styles.periode}>{periode}</p>}
                  {feuilles.length > 0 && (
                    <div className={styles.boutons}>
                      {feuilles.map((f, i) => (
                        <button
                          key={f.libelle}
                          type="button"
                          className={form.submit}
                          onClick={() => ouvrir(i)}
                        >
                          {f.libelle}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <ol className={styles.colonnes}>
                {etapes.map((etape, i) => {
                  const enHaut = i % 2 === 0;
                  return (
                    <li
                      key={etape.id}
                      className={`${styles.colonne} ${enHaut ? styles.haut : styles.bas} ${etape.passe ? styles.passe : ""}`}
                    >
                      <span className={styles.point} aria-hidden="true" />
                      <span className={styles.tige} aria-hidden="true" />
                      <div className={styles.contenu}>
                        {etape.visuel && etape.photos && etape.photos.length > 0 && etape.hrefPile ? (
                          <a href={etape.hrefPile} className={styles.pile} aria-label={`Voir les photos de ${etape.titre}`}>
                            {etape.photos
                              .filter((ph) => ph.vignette !== etape.visuel!.src)
                              .slice(0, 3)
                              .map((ph) => (
                                <img key={ph.vignette} src={ph.vignette} alt="" className={styles.tirage} draggable={false} />
                              ))}
                            <img
                              src={etape.visuel.src}
                              alt={etape.visuel.alt}
                              className={`${classeVisuel(etape.visuel.forme)} ${styles.dessusPile} ${etape.photos.some((ph) => ph.vignette === etape.visuel!.src) ? styles.couverture : ""}`}
                              draggable={false}
                            />
                          </a>
                        ) : etape.visuel && etape.photos && etape.photos.length > 0 ? (
                          <button
                            type="button"
                            className={styles.pile}
                            onClick={() => ouvrirAlbum(etape)}
                            aria-label={`Voir les photos de ${etape.titre}`}
                          >
                            {etape.photos
                              .filter((ph) => ph.vignette !== etape.visuel!.src)
                              .slice(0, 3)
                              .map((ph) => (
                                <img key={ph.vignette} src={ph.vignette} alt="" className={styles.tirage} draggable={false} />
                              ))}
                            <img
                              src={etape.visuel.src}
                              alt={etape.visuel.alt}
                              className={`${classeVisuel(etape.visuel.forme)} ${styles.dessusPile} ${etape.photos.some((ph) => ph.vignette === etape.visuel!.src) ? styles.couverture : ""}`}
                              draggable={false}
                            />
                            <span className={styles.pastille}>
                              {etape.photos.length} photo{etape.photos.length > 1 ? "s" : ""}
                            </span>
                          </button>
                        ) : etape.visuel && etape.visuel.forme === "affiche" ? (
                          <button
                            type="button"
                            className={styles.boutonAffiche}
                            onClick={() => agrandir(etape.visuel!)}
                            aria-label={`Voir en grand : ${etape.visuel.alt}`}
                          >
                            <img
                              src={etape.visuel.src}
                              alt={etape.visuel.alt}
                              className={classeVisuel("affiche")}
                              draggable={false}
                            />
                          </button>
                        ) : etape.visuel ? (
                          <img
                            src={etape.visuel.src}
                            alt={etape.visuel.alt}
                            className={classeVisuel(etape.visuel.forme)}
                            draggable={false}
                          />
                        ) : null}
                        {etape.etiquette && (
                          <p className={styles.etiquette}>{etape.etiquette}</p>
                        )}
                        <h2 className={styles.date}>{etape.titre}</h2>
                        {etape.calendrier && etape.calendrier.length > 0 && (
                          <Calendrier entrees={etape.calendrier} />
                        )}
                        {etape.detail && <p className={styles.detail}>{etape.detail}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>
      </section>

      <dialog
        ref={albumRef}
        className={styles.album}
        aria-label={album ? `Photos de ${album.titre}` : "Photos"}
        onClose={() => setAlbum(null)}
      >
        {album && (
          <>
            <button
              type="button"
              className={styles.fermerAlbum}
              onClick={() => albumRef.current?.close()}
              aria-label="Fermer"
            >
              ×
            </button>
            <div className={styles.albumEntete}>
              {album.visuel?.forme === "affiche" && !album.photos?.some((ph) => ph.vignette === album.visuel!.src) && (
                <button
                  type="button"
                  className={styles.boutonAffiche}
                  onClick={() => agrandir(album.visuel!)}
                  aria-label={`Voir en grand : ${album.visuel.alt}`}
                >
                  <img src={album.visuel.src} alt={album.visuel.alt} className={styles.albumAffiche} draggable={false} />
                </button>
              )}
              <h2 className={styles.albumAnnee}>{album.titre}</h2>
            </div>
            {parEvenement(album.photos ?? []).map(([evenement, photos]) => (
              <section key={evenement}>
                <h3 className={styles.albumEvenement}>{evenement}</h3>
                <div className={styles.albumGrille}>
                  {photos.map((ph, j) => (
                    <button
                      key={ph.vignette}
                      type="button"
                      className={styles.albumPhoto}
                      onClick={() => ouvrirSerie(photos, j)}
                      aria-label={`Voir en grand : ${ph.alt}, photo ${j + 1}`}
                    >
                      <img src={ph.vignette} alt="" loading="lazy" draggable={false} />
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </dialog>

      <dialog
        ref={grandeRef}
        className={styles.dialogueImage}
        aria-label={grande?.alt ?? "Affiche"}
        onClick={(e) => {
          if (e.target === e.currentTarget) refermerGrande();
        }}
        onClose={() => {
          setGrande(null);
          setSerie(null);
        }}
        onKeyDown={(e) => {
          if (!serie) return;
          if (e.key === "ArrowRight") avancer(1);
          if (e.key === "ArrowLeft") avancer(-1);
        }}
      >
        {grande && (
          <figure className={styles.grande}>
            <button
              type="button"
              className={styles.fermerGrande}
              onClick={refermerGrande}
              aria-label="Fermer"
            >
              ×
            </button>
            <img src={grande.src} alt={grande.alt} draggable={false} />
            <figcaption>
              {grande.alt}
              {serie && serie.photos.length > 1 && ` · ${serie.i + 1} / ${serie.photos.length}`}
            </figcaption>
            {serie && serie.photos.length > 1 && (
              <>
                <button type="button" className={`${styles.flecheGrande} ${styles.flecheGauche}`} onClick={() => avancer(-1)} aria-label="Photo précédente">
                  ‹
                </button>
                <button type="button" className={`${styles.flecheGrande} ${styles.flecheDroite}`} onClick={() => avancer(1)} aria-label="Photo suivante">
                  ›
                </button>
              </>
            )}
          </figure>
        )}
      </dialog>

      {feuilles.map((f, i) => (
        <dialog
          key={f.libelle}
          ref={(el) => {
            dialogsRef.current[i] = el;
          }}
          className={styles.dialogue}
          aria-label={f.libelle}
          onClick={(e) => {
            // Un clic sur le voile, hors de la feuille, ferme.
            if (e.target === e.currentTarget) fermer(i);
          }}
        >
          <div className={styles.feuille}>
            <button
              type="button"
              className={styles.fermer}
              onClick={() => fermer(i)}
              aria-label="Fermer"
            >
              ×
            </button>
            <div className={styles.texte}>{f.contenu}</div>
          </div>
        </dialog>
      ))}
    </>
  );
}
