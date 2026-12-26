"use client";

import { activites, metiersCourts } from "@/lib/lettre-metier";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { NoeudOrbite, ProjetOrbite } from "@/lib/orbite";
import FeuArtificeAuPassage from "./FeuArtificeAuPassage";
import CielAccueil from "./CielAccueil";
import CaseEmailAvion from "./CaseEmailAvion";
import ScenePro, { DEPART_PRODUCTEUR, DEPART_TALENTS, RAYON_PRODUCTEUR, RAYON_TALENTS } from "./ScenePro";
import { METIERS_ACCUEIL, TALENTS } from "@/lib/metiers-accueil";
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
 * Le passage : les pastilles se retournent sur elles-mêmes, icône d'un côté,
 * portrait de l'autre (17/12, Sarah : « Simplement retourner les pastilles »).
 * Côté Pro, les portraits attendent à la place des métiers ; en se
 * retournant, ils glissent vers la leur. Avant, un passage par lambeaux :
 * étiquette accueil-avant-pastilles-retournees.
 *
 * Avant, les métiers reliés à gauche, l'orbite à droite et la bande bleue
 * des CinéFans dessous : étiquette git accueil-avant-orbite-bascule.
 *
 * La scène est dessinée sur 700 × 700 et se réduit en pourcentages : les
 * positions sont calculées ici, une fois pour toutes.
 */
const SCENE = 700;
const RAYON_PERSONNAGES = RAYON_TALENTS;
const RAYON_EQUIPE = RAYON_PRODUCTEUR;
const TAILLE_PERSONNAGE = 88;
const TAILLE_EQUIPE = 100;
const CADENCE_BULLE_MS = 2600;
const CADENCE_METIER_MS = 4000;
/** Après un clic sur un métier, le tour reprend au bout de ce temps. */
const REPRISE_MS = 9000;
/** Le temps que toutes les pastilles soient retournées. */
const PASSAGE_MS = 1000;

type Cote = "pro" | "cinefan";

type Place = NoeudOrbite & {
  style: CSSProperties;
  /** Sa place tant que le côté Pro est montré : celle d'un métier. */
  attente: CSSProperties;
  famille: "personnage" | "equipe" };

function position(angle: number, rayon: number, taille: number): CSSProperties {
  const pct = (v: number) => `${((v / SCENE) * 100).toFixed(3)}%`;
  return {
    left: pct(SCENE / 2 + rayon * Math.cos(angle) - taille / 2),
    top: pct(SCENE / 2 + rayon * Math.sin(angle) - taille / 2),
    width: pct(taille),
  };
}

function placer(
  noeuds: NoeudOrbite[],
  rayon: number,
  taille: number,
  depart: number,
  famille: Place["famille"],
  /** Combien de métiers sur ce cercle, côté Pro. */
  metiers: number,
): Place[] {
  return noeuds.map((n, i) => {
    const voisin = Math.round((i * metiers) / noeuds.length) % metiers;
    return {
      ...n,
      famille,
      style: position(depart + (i * 2 * Math.PI) / noeuds.length, rayon, taille),
      attente: position(depart + (voisin * 2 * Math.PI) / metiers, rayon, taille),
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
  cinefans = null,
}: {
  projet: ProjetOrbite | null;
  /** Sans compte : la case email est sous les métiers. */
  visiteur?: boolean;
  /** Le nombre de CinéFans, lien vers leur page ; absent = pas de lien. */
  cinefans?: number | null;
}) {
  const [choix, setChoix] = useState<Place | null>(null);
  const [vedette, setVedette] = useState(0);
  const [cote, setCote] = useState<Cote>("pro");
  // Le passage d'un côté à l'autre est en cours.
  const [passage, setPassage] = useState(false);
  // Le métier allumé. Un clic retient le sien un moment, puis le tour reprend ;
  // il attend aussi tant que le visiteur écrit son adresse.
  const [metier, setMetier] = useState(0);
  const [seul, setSeul] = useState(true);
  const [metierClique, setMetierClique] = useState<string | null>(null);
  const reprise = useRef<number | undefined>(undefined);

  const personnages = projet
    ? placer(projet.personnages, RAYON_PERSONNAGES, TAILLE_PERSONNAGE, DEPART_TALENTS, "personnage", TALENTS.length)
    : [];
  const equipe = projet
    ? placer(projet.equipe, RAYON_EQUIPE, TAILLE_EQUIPE, DEPART_PRODUCTEUR, "equipe", 1)
    : [];
  const tour = alterner(personnages, equipe);
  const nomEnVedette = choix || cote !== "cinefan" || passage ? null : tour[vedette % Math.max(tour.length, 1)]?.id;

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

  useEffect(() => () => window.clearTimeout(reprise.current), []);

  /* La fin du retournement : l'autre côté se cache pour de bon. */
  useEffect(() => {
    if (!passage) return;
    const fin = setTimeout(() => setPassage(false), PASSAGE_MS);
    return () => clearTimeout(fin);
  }, [passage, cote]);

  const arreterTour = () => {
    window.clearTimeout(reprise.current);
    setSeul(false);
  };
  const reprendreTour = (dans = 0) => {
    window.clearTimeout(reprise.current);
    reprise.current = window.setTimeout(() => setSeul(true), dans);
  };

  const basculer = (vers: Cote) => {
    if (vers === cote) return;
    setChoix(null);
    setCote(vers);
    if (vers === "pro") reprendreTour();
    setPassage(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  };

  const classeCote = (c: Cote) =>
    `${styles.cote} ${c === "pro" ? styles.envers : ""} ${c === cote ? styles.coteVu : passage ? styles.cotePart : styles.coteCache}`;
  const actif = METIERS_ACCUEIL[metier];

  const rond = (n: Place, i: number) => (
    <div key={n.id} className={styles.place} style={cote === "pro" ? n.attente : n.style}>
      <div className={styles.droit}>
        <div className={styles.face} style={{ "--rang": i + 1 } as CSSProperties}>
        <button
          type="button"
          className={`${styles.noeud} ${styles[n.famille]} ${choix?.id === n.id ? styles.choisi : ""} ${nomEnVedette === n.id ? styles.allume : ""}`}
          onClick={() => setChoix(n)}
          aria-label={`${n.nom}, ${n.etiquette}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={n.image} alt="" style={n.cadrage ? { objectPosition: n.cadrage } : undefined} />
        </button>
        </div>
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
          {/* 17/12 (Sarah) : « WeFilmGood » seul, et la phrase des 10 ans
              dessous. Avant, « WeFilmGood a 10 ans ! » : étiquette
              accueil-avant-titre-seul. 18/12 : plus de point après le titre,
              phrase « fête ses 10 ans » et ligne des nouveautés (avant :
              étiquette accueil-avant-fete-ses-10-ans). */}
          <span className={styles.ligne}>
            <span className={styles.rouge}>We</span>Film
            <span className={styles.rouge}>Good</span>
          </span>
        </h1>
        <p className={styles.phrase}>
          La plateforme de rencontres Auteurs, Producteurs, Talents fête ses
          10&nbsp;ans&nbsp;!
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
        <div className={`${styles.scene} ${choix ? styles.enPause : ""}`}>
          <div className={classeCote("pro")}>
            <ScenePro
              eclaire={metier}
              onChoix={(i) => {
                arreterTour();
                reprendreTour(REPRISE_MS);
                setMetier(i);
                setMetierClique(METIERS_ACCUEIL[i].id);
              }}
            />
          </div>

          {projet && (
          <div className={classeCote("cinefan")}>
            <svg className={`${styles.cercles} ${styles.decor}`} viewBox="0 0 700 700" aria-hidden="true">
              <circle cx="350" cy="350" r={RAYON_PERSONNAGES} className={styles.cerclePersonnages} />
              <circle cx="350" cy="350" r={RAYON_EQUIPE} className={styles.cercleEquipe} />
            </svg>

            <Link href={projet.cinecrush ? "/cinecrush" : `/projet/${projet.id}`} className={`${styles.centre} ${styles.face}`}>
              <span className={styles.centreGenre}>
                {projet.cinecrush ? (
                  <>
                    {/* « de la semaine » (17/12, Sarah) : on vote chaque semaine ; le bilan se fait à la fin du mois. */}
                    <span>Vote pour le</span>
                    <span>CinéCrush</span>
                    <span>de la semaine</span>
                  </>
                ) : projet.bientot ? (
                  <>
                    {/* CinéCrush fermé (12/12, Sarah) : « Bientôt, vote pour le CinéCrush de la semaine » (17/12). */}
                    <span>Bientôt,</span>
                    <span>vote pour le</span>
                    <span>CinéCrush</span>
                    <span>de la semaine</span>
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

            <span className={`${styles.nomCercle} ${styles.decor} ${styles.nomPersonnages}`}>
              <i aria-hidden="true" />
              Les personnages
            </span>
            {equipe.length > 0 && (
              <span className={`${styles.nomCercle} ${styles.decor} ${styles.nomEquipe}`}>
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

        {/* Côté Pro : la phrase du métier allumé, dans sa couleur, sous
            l'animation (18/12, Sarah). Avant, à gauche au-dessus de la case
            email : étiquette accueil-avant-phrase-sous-animation. */}
        <p
          className={`${styles.phraseMetier} ${styles.sousScene} ${cote === "pro" ? "" : styles.sousSceneCachee}`}
          aria-live={seul ? "off" : "polite"}
        >
          <span key={actif.id} style={{ color: actif.couleur }}>
            {actif.texte}
          </span>
        </p>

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
        {/* Côté Pro : la case email, puis le texte « qui nous sommes », monté
            de la partie blanche (18/12, Sarah : « ce texte appartient à la
            page hero et participe à l'envie de nous rejoindre »). Il passe
            sous la case pour qu'elle ne descende pas. Avant, le texte « Tu
            es scénariste… » au-dessus de la case : étiquette
            accueil-avant-manifeste-dans-le-hero. */}
        <div className={`${styles.volet} ${cote === "pro" ? "" : styles.voletCache}`}>
          {visiteur && (
            <div onFocus={arreterTour} onBlur={() => reprendreTour(REPRISE_MS)}>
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
          <p className={styles.phrasePro}>
            Nous recherchons des histoires qui réinventent le monde, qui nous grandissent et nous
            rassemblent. Sois rebelle, lanceur d’alerte, visionnaire, salvateur, atypique, poétique,
            eco-warrior, anticonformiste, «&nbsp;badass&nbsp;»,... Comédies, films de genre,
            documentaires... Quel que soit l’imaginaire. C’est à toi créateur, producteur, comédien,
            compositeur, financier de le mettre en image pour le transmettre au public
          </p>
        </div>

        {/* Côté CinéFan : la phrase de Sarah, qui ne change pas. L'adresse
            nouvelle devient un profil CinéFan ; le lien reçu mène au
            CinéCrush, ou à son message d'attente tant qu'il est fermé. */}
        {projet && (
          <div className={`${styles.volet} ${cote === "cinefan" ? "" : styles.voletCache}`}>
            {/* La case email au-dessus du texte, comme côté Pro : elle ne
                change pas de place quand on bascule (18/12, Sarah). */}
            {visiteur && (
              <CaseEmailAvion
                label={
                  <>
                    Rejoins
                    <br />
                    les CinéFans
                  </>
                }
                avionAttend
                exemple="rejoinsnous@exemple.com"
                next="/cinecrush"
                hauteur={56}
                lettre={0.27}
                cinefan
                fete
              />
            )}
            <p className={styles.phraseCinefan}>
              Plonge dans l’univers d’un auteur qui te raconte son histoire (StoryPitch de
              2&nbsp;minutes). WeFilmGood te propose en même temps un film réalisé sur la même
              thématique&nbsp;: les CinéFans le visionnent gratuitement, nourrissent l’auteur de leurs
              avis et peuvent voter pour le film qu’ils aimeraient le plus voir porté à
              l’écran.
            </p>
            {/* La page des avis (26/12, Sarah : « depuis l'accueil et le Menu »),
                à la façon du lien « N témoignages » plus bas : le nombre est compté. */}
            {cinefans != null && cinefans > 0 && (
              <p className={styles.lienCinefans}>
                <Link href="/cinefan">{cinefans.toLocaleString("fr-FR")} CinéFans</Link>
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
