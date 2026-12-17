"use client";

import { activites, metiersCourts } from "@/lib/lettre-metier";
import Link from "next/link";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { NoeudOrbite, ProjetOrbite } from "@/lib/orbite";
import FeuArtificeAuPassage from "./FeuArtificeAuPassage";
import CategoriesAccueil from "./CategoriesAccueil";
import styles from "./GalaxieAccueil.module.css";

/**
 * L'en-tête de l'accueil : « Explorez l'Univers WeFilmGood ».
 *
 * Un projet au centre, comme un soleil ; ses personnages tournent sur le
 * premier cercle, son équipe sur le second. Chaque rond se présente à
 * tour de rôle dans une bulle, pour qu'on comprenne les deux cercles sans
 * explication. Un clic arrête l'orbite et ouvre la fiche du rond.
 *
 * La scène est dessinée sur 700 × 700 et se réduit en pourcentages : les
 * positions sont calculées ici, une fois pour toutes.
 */
const SCENE = 700;
const RAYON_PERSONNAGES = 190;
const RAYON_EQUIPE = 300;
const TAILLE_PERSONNAGE = 88;
const TAILLE_EQUIPE = 100;
const CADENCE_BULLE_MS = 2600;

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
  motsCles = null,
  themes = null,
  sousOrbite = null,
  visiteur = false,
}: {
  projet: ProjetOrbite | null;
  /** Le nombre de mots-clés différents du site, compté dans la base. */
  motsCles?: number | null;
  /** Le nombre de thèmes, le même que sur la page de l'adhésion. */
  themes?: number | null;
  /** Ce qui se pose sous l'orbite (la case « Rejoins les CinéFans »). */
  sousOrbite?: ReactNode;
  /** Sans compte : un métier cliqué ouvre la case email. */
  visiteur?: boolean;
}) {
  const [choix, setChoix] = useState<Place | null>(null);
  const [vedette, setVedette] = useState(0);

  const personnages = projet
    ? placer(projet.personnages, RAYON_PERSONNAGES, TAILLE_PERSONNAGE, -Math.PI / 2, "personnage")
    : [];
  const equipe = projet
    ? placer(projet.equipe, RAYON_EQUIPE, TAILLE_EQUIPE, -Math.PI / 6, "equipe")
    : [];
  const tour = alterner(personnages, equipe);
  const nomEnVedette = choix ? null : tour[vedette % Math.max(tour.length, 1)]?.id;

  useEffect(() => {
    if (choix || tour.length === 0) return;
    const minuteur = setInterval(() => setVedette((v) => (v + 1) % tour.length), CADENCE_BULLE_MS);
    return () => clearInterval(minuteur);
  }, [choix, tour.length]);

  const rond = (n: Place) => (
    <div key={n.id} className={styles.place} style={n.style}>
      <div className={styles.droit}>
        <button
          type="button"
          className={`${styles.noeud} ${styles[n.famille]} ${choix?.id === n.id ? styles.choisi : ""}`}
          onClick={() => setChoix(n)}
          aria-label={`${n.nom}, ${n.etiquette}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={n.image} alt="" style={n.cadrage ? { objectPosition: n.cadrage } : undefined} />
        </button>
        {nomEnVedette === n.id && (
          <span className={styles.bulle} aria-hidden="true">
            <span className={`${styles.bulleEtiquette} ${styles[n.famille]}`}>{metiersCourts(n.etiquette)}</span>
            <span className={styles.bulleNom}>{n.nom}</span>
          </span>
        )}
      </div>
    </div>
  );

  return (
    <section className={`${styles.galaxie} ${projet && sousOrbite ? styles.avecCase : ""}`}>
      <div className={styles.texte}>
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
        {/* Le texte de Sarah (04/12) remplace le sous-titre « La plateforme
            de rencontres… » et le bouton « Dépose ton projet » : chaque
            catégorie de talents a sa couleur et ouvre sa bande. */}
        <CategoriesAccueil motsCles={motsCles} themes={themes} visiteur={visiteur} />
      </div>

      {projet && (
        <div className={styles.cadreScene}>
          <div className={`${styles.scene} ${choix ? styles.enPause : ""}`}>
            <svg className={styles.cercles} viewBox="0 0 700 700" aria-hidden="true">
              <circle cx="350" cy="350" r={RAYON_PERSONNAGES} className={styles.cerclePersonnages} />
              <circle cx="350" cy="350" r={RAYON_EQUIPE} className={styles.cercleEquipe} />
            </svg>

            <Link href={projet.cinecrush ? "/cinecrush" : `/projet/${projet.id}`} className={styles.centre}>
              <span className={styles.centreGenre}>
                {projet.cinecrush ? (
                  <>
                    {/* « Vote pour le CinéCrush de la semaine » (04/12, Sarah). */}
                    <span>Vote pour le</span>
                    <span>CinéCrush</span>
                    <span>de la semaine</span>
                  </>
                ) : projet.bientot ? (
                  <>
                    {/* CinéCrush fermé (12/12, Sarah) : « Bientôt, vote pour le CinéCrush de la semaine ». */}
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

          <p className={styles.legende} aria-hidden="true">
            <span className={styles.nomPersonnagesLegende}>
              <i /> Les personnages
            </span>
            {equipe.length > 0 && (
              <span className={styles.nomEquipeLegende}>
                <i /> L’équipe
              </span>
            )}
          </p>
          {/* Sous l'orbite (07/12, Sarah : « c'est ici que je voyais le
              bouton CinéCrush ») : la case email « Rejoins les CinéFans »,
              donnée par la page, pour les visiteurs seulement. */}
          {sousOrbite && <div className={styles.sousOrbite}>{sousOrbite}</div>}
        </div>
      )}
    </section>
  );
}
