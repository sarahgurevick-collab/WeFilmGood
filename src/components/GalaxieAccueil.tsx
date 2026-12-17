"use client";

import { activites, metiersCourts } from "@/lib/lettre-metier";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { NoeudOrbite, ProjetOrbite } from "@/lib/orbite";
import FeuArtificeAuPassage from "./FeuArtificeAuPassage";
import CielAccueil from "./CielAccueil";
import CaseEmailAvion from "./CaseEmailAvion";
import ScenePro from "./ScenePro";
import { METIERS_ACCUEIL } from "@/lib/metiers-accueil";
import styles from "./GalaxieAccueil.module.css";

/**
 * L'en-tête de l'accueil : une orbite à deux côtés et un bouton pour passer
 * de l'un à l'autre (17/12/2026, Sarah : « essayer avec un bouton (toggle)
 * […] la même animation pour l'un et l'autre »).
 *
 * - « Pro », toujours le premier vu : l'auteur au centre, les talents autour,
 *   le producteur plus loin (ScenePro). Chacun s'allume à son tour, avec sa
 *   phrase à gauche.
 * - « CinéFan » : le projet du CinéCrush au centre, comme un soleil ; ses
 *   personnages sur le premier cercle, son équipe sur le second. Les
 *   portraits s'allument à tour de rôle, leur nom dessous ; la phrase à
 *   gauche ne change pas. Un clic arrête l'orbite et ouvre la fiche du rond.
 *
 * Le passage : l'image qui arrive mange l'autre par lambeaux, d'après
 * « Morph Gallery » (21st.dev), refait ici avec deux filtres SVG : un bruit
 * dont le seuil descend, et un liseré de couleur au bord.
 *
 * Avant, les métiers reliés à gauche, l'orbite à droite et la bande bleue
 * des CinéFans dessous : étiquette git accueil-avant-orbite-bascule.
 *
 * La scène est dessinée sur 700 × 700 et se réduit en pourcentages : les
 * positions sont calculées ici, une fois pour toutes.
 */
const SCENE = 700;
const RAYON_PERSONNAGES = 195;
const RAYON_EQUIPE = 300;
const TAILLE_PERSONNAGE = 88;
const TAILLE_EQUIPE = 100;
const CADENCE_BULLE_MS = 2600;
const CADENCE_METIER_MS = 4000;
const PASSAGE_MS = 1500;
/** Le liseré du passage : doré vers CinéFan, le bleu-violet des traits de lumière vers Pro. */
const LISERE = { pro: "0.39 0.4 0.98", cinefan: "0.95 0.76 0.19" };

type Cote = "pro" | "cinefan";

/** Une matrice qui garde le bruit au-dessus du seuil (en dessous si `inverse`). */
function matrice(seuil: number, couleur = "1 1 1", inverse = false) {
  const [r, v, b] = couleur.split(" ");
  const k = inverse ? -14 : 14;
  return `0 0 0 0 ${r} 0 0 0 0 ${v} 0 0 0 0 ${b} ${k} 0 0 0 ${-k * seuil}`;
}

type Place = NoeudOrbite & { style: CSSProperties; famille: "personnage" | "equipe" };

function placer(
  noeuds: NoeudOrbite[],
  rayon: number,
  taille: number,
  depart: number,
  famille: Place["famille"],
): Place[] {
  return noeuds.map((n, i) => {
    const angle = depart + (i * 2 * Math.PI) / noeuds.length;
    const x = SCENE / 2 + rayon * Math.cos(angle) - taille / 2;
    const y = SCENE / 2 + rayon * Math.sin(angle) - taille / 2;
    return {
      ...n,
      famille,
      style: {
        left: `${(x / SCENE) * 100}%`,
        top: `${(y / SCENE) * 100}%`,
        width: `${(taille / SCENE) * 100}%`,
      },
    };
  });
}

/** Personnage, talent, personnage, talent… puis le reste. */
function alterner(a: Place[], b: Place[]): Place[] {
  const tour: Place[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i]) tour.push(a[i]);
    if (b[i]) tour.push(b[i]);
  }
  return tour;
}

export default function GalaxieAccueil({
  projet,
  visiteur = false,
}: {
  projet: ProjetOrbite | null;
  /** Sans compte : la case email est sous les métiers. */
  visiteur?: boolean;
}) {
  const [choix, setChoix] = useState<Place | null>(null);
  const [vedette, setVedette] = useState(0);
  const [cote, setCote] = useState<Cote>("pro");
  // Le passage d'un côté à l'autre est en cours.
  const [passage, setPassage] = useState(false);
  // Le métier allumé ; le tour s'arrête dès que le visiteur en touche un.
  const [metier, setMetier] = useState(0);
  const [seul, setSeul] = useState(true);
  const [metierClique, setMetierClique] = useState<string | null>(null);
  const arrive = useRef<SVGFEColorMatrixElement>(null);
  const lisere = useRef<SVGFEColorMatrixElement>(null);
  const part = useRef<SVGFEColorMatrixElement>(null);

  const personnages = projet
    ? placer(projet.personnages, RAYON_PERSONNAGES, TAILLE_PERSONNAGE, -Math.PI / 2, "personnage")
    : [];
  const equipe = projet
    ? placer(projet.equipe, RAYON_EQUIPE, TAILLE_EQUIPE, -Math.PI / 6, "equipe")
    : [];
  const tour = alterner(personnages, equipe);
  const nomEnVedette = choix ? null : tour[vedette % Math.max(tour.length, 1)]?.id;

  useEffect(() => {
    if (cote !== "cinefan" || choix || tour.length === 0) return;
    const minuteur = setInterval(() => setVedette((v) => (v + 1) % tour.length), CADENCE_BULLE_MS);
    return () => clearInterval(minuteur);
  }, [cote, choix, tour.length]);

  /* Le tour des métiers, côté Pro. */
  useEffect(() => {
    if (cote !== "pro" || !seul) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const minuteur = setInterval(() => {
      if (!document.hidden) setMetier((m) => (m + 1) % METIERS_ACCUEIL.length);
    }, CADENCE_METIER_MS);
    return () => clearInterval(minuteur);
  }, [cote, seul]);

  /* Le passage par lambeaux : le seuil du bruit descend, image par image. */
  useLayoutEffect(() => {
    if (!passage) return;
    const poser = (u: number) => {
      const seuil = 0.86 - 0.78 * u;
      arrive.current?.setAttribute("values", matrice(seuil));
      lisere.current?.setAttribute("values", matrice(seuil - 0.06, LISERE[cote]));
      part.current?.setAttribute("values", matrice(seuil, undefined, true));
    };
    poser(0);
    let debut = 0;
    let image = requestAnimationFrame(function avancer(t) {
      debut ||= t;
      const u = Math.min(1, (t - debut) / PASSAGE_MS);
      poser(u * u * (3 - 2 * u));
      if (u < 1) image = requestAnimationFrame(avancer);
      else setPassage(false);
    });
    return () => cancelAnimationFrame(image);
  }, [passage, cote]);

  const basculer = (vers: Cote) => {
    if (vers === cote) return;
    setChoix(null);
    setCote(vers);
    setPassage(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  };

  const classeCote = (c: Cote) =>
    `${styles.cote} ${c === cote ? styles.coteVu : passage ? styles.cotePart : styles.coteCache}`;
  const filtre = (c: Cote): CSSProperties | undefined =>
    passage ? { filter: `url(#${c === cote ? "orbite-arrive" : "orbite-part"})` } : undefined;
  const actif = METIERS_ACCUEIL[metier];

  const rond = (n: Place) => (
    <div key={n.id} className={styles.place} style={n.style}>
      <div className={styles.droit}>
        <button
          type="button"
          className={`${styles.noeud} ${styles[n.famille]} ${choix?.id === n.id ? styles.choisi : ""} ${nomEnVedette === n.id ? styles.allume : ""}`}
          onClick={() => setChoix(n)}
          aria-label={`${n.nom}, ${n.etiquette}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={n.image} alt="" style={n.cadrage ? { objectPosition: n.cadrage } : undefined} />
        </button>
        {nomEnVedette === n.id && (
          <span className={styles.bulle} aria-hidden="true">
            {/* Un personnage : son nom seul (17/12, Sarah). */}
            {n.famille === "equipe" && (
              <span className={`${styles.bulleEtiquette} ${styles.equipe}`}>{metiersCourts(n.etiquette)}</span>
            )}
            <span className={styles.bulleNom}>{n.nom}</span>
          </span>
        )}
      </div>
    </div>
  );

  return (
    <section className={styles.galaxie}>
      <CielAccueil />
      <div className={styles.tete}>
        {/* Le feu d'artifice des 10 ans éclate autour du titre à l'arrivée
            sur la page (03/12, Sarah). */}
        <FeuArtificeAuPassage className={styles.cadreTitre} delai={2000}>
        <h1 className={styles.titre}>
          {/* 17/12 (Sarah) : « WeFilmGood. » seul, et la phrase des 10 ans
              dessous. Avant, « WeFilmGood a 10 ans ! » : étiquette
              accueil-avant-titre-seul. */}
          <span className={styles.ligne}>
            <span className={styles.rouge}>We</span>Film
            <span className={styles.rouge}>Good</span>.
          </span>
        </h1>
        <p className={styles.phrase}>
          La plateforme de rencontre Auteurs, Producteurs, Talents a 10&nbsp;ans&nbsp;!
        </p>
        </FeuArtificeAuPassage>
        {projet && (
          <div className={`${styles.bascule} ${cote === "cinefan" ? styles.basculeCinefan : ""}`}>
            <button type="button" aria-pressed={cote === "pro"} onClick={() => basculer("pro")}>
              Pro
            </button>
            <button type="button" aria-pressed={cote === "cinefan"} onClick={() => basculer("cinefan")}>
              CinéFan
            </button>
          </div>
        )}
      </div>

      <div className={styles.cadreScene}>
        {/* Les filtres du passage. Le même bruit (seed) pour les deux côtés :
            ce qui s'efface de l'un est ce qui apparaît de l'autre. */}
        <svg width="0" height="0" className={styles.filtres} aria-hidden="true">
          <filter id="orbite-arrive" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="4" seed="7" result="bruit" />
            <feColorMatrix ref={arrive} in="bruit" type="matrix" result="masque" />
            <feColorMatrix ref={lisere} in="bruit" type="matrix" result="large" />
            <feComposite in="SourceGraphic" in2="masque" operator="in" result="image" />
            <feComposite in="large" in2="masque" operator="out" result="bord" />
            {/* Le disque presque invisible de la scène (.coteVu::before),
                rendu plein : le liseré ne sort pas de l'orbite. */}
            <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 60 0" result="disque" />
            <feComposite in="bord" in2="disque" operator="in" result="feu" />
            <feMerge>
              <feMergeNode in="feu" />
              <feMergeNode in="image" />
            </feMerge>
          </filter>
          <filter id="orbite-part" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="4" seed="7" result="bruit" />
            <feColorMatrix ref={part} in="bruit" type="matrix" result="masque" />
            <feComposite in="SourceGraphic" in2="masque" operator="in" />
          </filter>
        </svg>

        <div className={`${styles.scene} ${choix ? styles.enPause : ""}`}>
          <div className={classeCote("pro")} style={filtre("pro")}>
            <ScenePro
              eclaire={metier}
              onChoix={(i) => {
                setSeul(false);
                setMetier(i);
                setMetierClique(METIERS_ACCUEIL[i].id);
              }}
            />
          </div>

          {projet && (
          <div className={classeCote("cinefan")} style={filtre("cinefan")}>
            <svg className={styles.cercles} viewBox="0 0 700 700" aria-hidden="true">
              <circle cx="350" cy="350" r={RAYON_PERSONNAGES} className={styles.cerclePersonnages} />
              <circle cx="350" cy="350" r={RAYON_EQUIPE} className={styles.cercleEquipe} />
            </svg>

            <Link href={projet.cinecrush ? "/cinecrush" : `/projet/${projet.id}`} className={styles.centre}>
              <span className={styles.centreGenre}>
                {projet.cinecrush ? (
                  <>
                    {/* « Vote pour le CinéCrush du mois » : le vote est en fin de mois (17/12, Sarah). */}
                    <span>Vote pour le</span>
                    <span>CinéCrush</span>
                    <span>du mois</span>
                  </>
                ) : projet.bientot ? (
                  <>
                    {/* CinéCrush fermé (12/12, Sarah) : « Bientôt, vote pour le CinéCrush du mois » (17/12). */}
                    <span>Bientôt,</span>
                    <span>vote pour le</span>
                    <span>CinéCrush</span>
                    <span>du mois</span>
                  </>
                ) : (
                  "Projet"
                )}
              </span>
              <span className={styles.centreTitre}>{projet.titre}</span>
            </Link>

            <div className={`${styles.anneau} ${styles.anneauPersonnages}`}>
              {personnages.map(rond)}
            </div>
            <div className={`${styles.anneau} ${styles.anneauEquipe}`}>{equipe.map(rond)}</div>

            <span className={`${styles.nomCercle} ${styles.nomPersonnages}`}>
              <i aria-hidden="true" />
              Les personnages
            </span>
            {equipe.length > 0 && (
              <span className={`${styles.nomCercle} ${styles.nomEquipe}`}>
                <i aria-hidden="true" />
                L’équipe
              </span>
            )}

            {choix && (
              <div className={styles.fiche} role="dialog" aria-label={choix.nom}>
                <div className={styles.ficheHaut}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={choix.image} alt="" className={styles.ficheImage} style={choix.cadrage ? { objectPosition: choix.cadrage } : undefined} />
                  <div className={styles.ficheNoms}>
                    <span className={`${styles.bulleEtiquette} ${styles[choix.famille]}`}>
                      {activites(choix.etiquette)}
                    </span>
                    <span className={styles.ficheNom}>{choix.nom}</span>
                  </div>
                  <button
                    type="button"
                    className={styles.fermer}
                    onClick={() => setChoix(null)}
                    aria-label="Fermer"
                  >
                    ×
                  </button>
                </div>
                {choix.bio && (
                  <p className={styles.ficheBio}>
                    {choix.bio}
                    {choix.bio.length >= 219 ? "…" : ""}
                  </p>
                )}
                {choix.lien && (
                  <Link href={choix.lien} className={styles.ficheLien}>
                    Voir le profil
                  </Link>
                )}
              </div>
            )}
          </div>

          )}
        </div>

        {projet && (
          <p className={`${styles.legende} ${cote === "pro" ? styles.legendeCachee : ""}`} aria-hidden="true">
            <span className={styles.nomPersonnagesLegende}>
              <i /> Les personnages
            </span>
            {equipe.length > 0 && (
              <span className={styles.nomEquipeLegende}>
                <i /> L’équipe
              </span>
            )}
          </p>
        )}
      </div>

      <div className={styles.bas}>
        {/* Côté Pro : la phrase du métier allumé, dans sa couleur. */}
        <div className={`${styles.volet} ${cote === "pro" ? "" : styles.voletCache}`}>
          <p className={styles.phraseMetier} aria-live={seul ? "off" : "polite"}>
            <span key={actif.id} style={{ color: actif.couleur }}>
              {actif.texte}
            </span>
          </p>
          {visiteur && (
            <div onFocus={() => setSeul(false)}>
              <CaseEmailAvion
                label="Rejoins-nous"
                exemple="rejoinsnous@exemple.com"
                avionAttend
                hauteur={56}
                lettre={0.29}
                fete
                pro
                metier={metierClique}
              />
            </div>
          )}
        </div>

        {/* Côté CinéFan : la phrase de Sarah, qui ne change pas. L'adresse
            nouvelle devient un profil CinéFan ; le lien reçu mène au
            CinéCrush, ou à son message d'attente tant qu'il est fermé. */}
        {projet && (
          <div className={`${styles.volet} ${cote === "cinefan" ? "" : styles.voletCache}`}>
            <p className={styles.phraseCinefan}>
              Plonge dans l’univers d’un auteur qui te raconte son histoire (StoryPitch de
              2&nbsp;minutes). WeFilmGood te propose en même temps un film réalisé sur la même
              thématique&nbsp;: les CinéFans le visionnent gratuitement, nourrissent l’auteur de leurs
              avis et peuvent voter à la fin du mois pour le film qu’ils aimeraient le plus voir porté à
              l’écran.
            </p>
            {visiteur && (
              <CaseEmailAvion
                label={
                  <>
                    Rejoins
                    <br />
                    les CinéFans
                  </>
                }
                next="/cinecrush"
                hauteur={56}
                lettre={0.27}
                cinefan
                fete
              />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
