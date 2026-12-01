"use client";

import Link from "next/link";
import { useState } from "react";
import formStyles from "@/components/form.module.css";
import { TEXTES } from "./textes";
import styles from "./page.module.css";

/** Un film de la page. Sans adhésion, la base ne donne que le haut de la liste. */
export type FilmProche = {
  cercle: 1 | 2;
  rang: number;
  mots_communs: string[];
  conseille: boolean;
  nouveau: boolean;
  affiche: boolean;
  cle: string;
  film_id?: number;
  titre?: string;
  annee?: number | null;
  realisateur?: string | null;
  serie?: boolean;
  resume?: string | null;
  commentaire?: string | null;
};

// En pourcentage du côté de la scène : le rayon de chaque cercle.
const RAYON = { 1: 24, 2: 44 } as const;

/**
 * Les deux cercles autour du projet (Sarah, 01/12/2026) : le premier porte
 * les films très proches, le second les moins proches. Un clic sur un film
 * ouvre son détail dessous. Sans adhésion, les affiches arrivent floutées
 * et le détail ne donne que les mots en commun.
 */
export default function Cercles({
  projetId,
  titreProjet,
  films,
  adherent,
}: {
  projetId: string;
  titreProjet: string;
  films: FilmProche[];
  adherent: boolean;
}) {
  const cle = (f: FilmProche) => `${f.cercle}-${f.rang}`;
  // Ouvert d'abord : un film nouveau s'il y en a un, sinon le plus proche.
  const [choisi, setChoisi] = useState(cle(films.find((f) => f.nouveau) ?? films[0]));
  const [sansImage, setSansImage] = useState<Set<string>>(new Set());
  const film = films.find((f) => cle(f) === choisi) ?? films[0];
  const adresse = (f: FilmProche) => `/api/films/affiche?projet=${projetId}&c=${f.cercle}&r=${f.rang}&v=${f.cle}${adherent ? "" : "f"}`;
  const aImage = (f: FilmProche) => f.affiche && !sansImage.has(cle(f));

  return (
    <>
      <div className={styles.scene}>
        <div className={`${styles.anneau} ${styles.anneau2}`} aria-hidden="true" />
        <div className={`${styles.anneau} ${styles.anneau1}`} aria-hidden="true" />
        <div className={styles.centre}>{titreProjet}</div>

        {([1, 2] as const).map((c) => {
          const duCercle = films.filter((f) => f.cercle === c);
          return duCercle.map((f, i) => {
            // Le second cercle est décalé : ses films ne sont pas derrière ceux du premier.
            const angle = -Math.PI / 2 + (c === 2 ? 0.35 : 0) + (i * 2 * Math.PI) / duCercle.length;
            return (
              <button
                key={cle(f)}
                type="button"
                className={`${styles.film} ${c === 1 ? styles.film1 : styles.film2}`}
                data-choisi={cle(f) === choisi}
                style={{ left: `${50 + Math.cos(angle) * RAYON[c]}%`, top: `${50 + Math.sin(angle) * RAYON[c]}%` }}
                onClick={() => setChoisi(cle(f))}
                aria-label={adherent ? f.titre : `${c === 1 ? TEXTES.tresProche : TEXTES.moinsProche} ${f.rang}`}
              >
                {aImage(f) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={adresse(f)}
                    alt=""
                    loading="lazy"
                    onError={() => setSansImage((s) => new Set(s).add(cle(f)))}
                  />
                ) : (
                  <span className={styles.sansAffiche}>{adherent ? f.titre : ""}</span>
                )}
                {f.nouveau && <span className={styles.point} aria-hidden="true" />}
              </button>
            );
          });
        })}
      </div>

      <p className={styles.legende}>
        <span className={styles.legende1}>{TEXTES.tresProche}</span>
        <span className={styles.legende2}>{TEXTES.moinsProche}</span>
        {films.some((f) => f.nouveau) && <span className={styles.legendeNouveau}>{TEXTES.nouveau}</span>}
      </p>

      <section className={styles.detail} aria-live="polite">
        {adherent ? (
          <>
            {aImage(film) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className={styles.affiche} src={adresse(film)} alt="" />
            )}
            <div className={styles.detailTexte}>
              <h2 className={styles.detailTitre}>
                {film.titre}
                {film.nouveau && <span className={styles.badge}>{TEXTES.nouveau}</span>}
              </h2>
              <p className={styles.detailLigne}>
                {[film.annee, film.realisateur, film.serie ? TEXTES.serie : null].filter(Boolean).join(" · ")}
              </p>
              <p className={styles.detailCercle} data-cercle={film.cercle}>
                {film.cercle === 1 ? TEXTES.tresProche : TEXTES.moinsProche}
              </p>
              {film.conseille && (
                <p className={styles.conseil}>
                  <strong>{TEXTES.conseille}</strong>
                  {film.commentaire ? ` — ${film.commentaire}` : ""}
                </p>
              )}
              {film.mots_communs.length > 0 && (
                <p className={styles.mots}>
                  {TEXTES.motsEnCommun} : {film.mots_communs.join(", ")}
                </p>
              )}
              {film.resume && (
                <details className={styles.resume}>
                  <summary>{TEXTES.resume}</summary>
                  <p>{film.resume}</p>
                </details>
              )}
            </div>
          </>
        ) : (
          <div className={styles.detailTexte}>
            <h2 className={styles.detailTitre}>{TEXTES.filmsProches(films.length)}</h2>
            <p className={styles.detailCercle} data-cercle={film.cercle}>
              {film.cercle === 1 ? TEXTES.tresProche : TEXTES.moinsProche}
            </p>
            {film.mots_communs.length > 0 && (
              <p className={styles.mots}>
                {TEXTES.motsEnCommun} : {film.mots_communs.join(", ")}
              </p>
            )}
            <Link href="/adhesion" className={formStyles.submit}>
              {TEXTES.adherer}
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
