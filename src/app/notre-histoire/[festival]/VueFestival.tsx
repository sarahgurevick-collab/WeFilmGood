"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import RoueAnnees from "@/components/RoueAnnees";
import type { AnneeSelection } from "@/data/selectionsCannes";
import { ancreProgramme, decouperLigne, morceauxAuteurs, type LienLigne, type LiensSelection } from "../rapprochement";
import styles from "../notre-histoire.module.css";

/**
 * Un festival de « Notre histoire » (15/10/2026, Sarah) : en haut, la roue
 * des années à gauche et les projets sélectionnés à droite — les noms
 * changent quand la roue tourne. Les photos sont sur la page d'entrée.
 *
 * 22/10 : chaque ligne « Titre - Auteur - Pays » relie le titre à sa fiche
 * et le nom à son profil quand la base les a retrouvés (liens), pour les
 * membres connectés. La frise arrive sur une année (anneeInitiale) et un
 * programme (ancre). 23/10 : sous la liste, les photos de l'année choisie
 * (photosParAnnee), un clic ouvre la photo en grand.
 *
 * 15/12 (Sarah : « à côté du logo, il pourrait y avoir des photos de
 * Cannes. Elles changent en fonction des années dans le tambour ? Avec
 * l'option d'agrandir ») : les photos de l'année quittent le bas de la
 * liste pour une bande à droite du logo, avec la pastille « N photos » de
 * la frise ; en grand, deux flèches font défiler toute l'année. Retour :
 * étiquette git « festival-avant-bande-photos ».
 */

/** Un festival de la rangée de logos, en haut de la page. */
export type FestivalRangee = {
  id: string;
  nom: string;
  logo: string | null;
  logoRond: boolean;
  logoClair: boolean;
  annees: number[];
};

export type PhotoBande = { vignette: string; grand: string; alt: string };

/** Les vignettes de la bande : les autres photos se voient en grand. */
const VIGNETTES_MAX = 8;
export default function VueFestival({
  id,
  festivals = [],
  nom,
  logo,
  logoRond = false,
  logoClair = false,
  annees,
  anneeInitiale,
  selections,
  liens = {},
  photosParAnnee = {},
}: {
  /** Le festival ouvert, et tous ceux de la rangée de logos (15/12). */
  id?: string;
  festivals?: FestivalRangee[];
  nom: string;
  logo: string | null;
  logoRond?: boolean;
  logoClair?: boolean;
  annees: number[];
  anneeInitiale?: number;
  selections: AnneeSelection[];
  liens?: LiensSelection;
  photosParAnnee?: Record<number, PhotoBande[]>;
}) {
  const [annee, setAnnee] = useState<number>(anneeInitiale ?? annees[0] ?? 0);
  const photos = photosParAnnee[annee] ?? [];
  const grandeRef = useRef<HTMLDialogElement>(null);
  // La photo ouverte en grand : son rang dans l'année choisie.
  const [rang, setRang] = useState<number | null>(null);
  const grande = rang === null ? null : (photos[rang] ?? null);
  const agrandir = (i: number) => {
    setRang(i);
    grandeRef.current?.showModal();
  };
  const refermer = () => grandeRef.current?.close();
  const passer = (pas: number) =>
    setRang((r) => (r === null || photos.length === 0 ? r : (r + pas + photos.length) % photos.length));
  // Les flèches du clavier font défiler aussi.
  useEffect(() => {
    if (rang === null) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") passer(-1);
      if (e.key === "ArrowRight") passer(1);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rang === null, photos.length]);
  const choisie = selections.find((s) => s.annee === annee);
  // Les sélections sans année (SATIS…) s'affichent sous la liste.
  const sansAnnee = selections.filter((s) => s.annee === undefined);

  // La rangée de logos (Sarah, 15/12 : « fais la rangée de logos pour passer
  // d'un festival à l'autre ») : on arrive sur la même année, sinon sur la
  // plus proche que ce festival connaît.
  const versFestival = (f: FestivalRangee) => {
    if (f.annees.length === 0 || !annee) return `/notre-histoire/${f.id}`;
    const proche = f.annees.reduce((m, a) => (Math.abs(a - annee) < Math.abs(m - annee) ? a : m), f.annees[0]);
    return `/notre-histoire/${f.id}?annee=${proche}`;
  };

  return (
    <>
      <div className={styles.haut}>
        <Link href="/notre-histoire" className={styles.retour}>
          ← Notre histoire
        </Link>
        {festivals.length > 1 && (
          <nav className={styles.rangee} aria-label="Festivals">
            {festivals.map((f) => (
              <Link
                key={f.id}
                href={versFestival(f)}
                className={`${styles.rangeeLien} ${f.id === id ? styles.rangeeActif : ""}`}
                aria-label={f.nom}
                aria-current={f.id === id ? "page" : undefined}
                title={f.nom}
              >
                {f.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={f.logo}
                    alt=""
                    className={f.logoRond ? styles.rangeeRond : f.logoClair ? styles.rangeeClair : styles.rangeeCarte}
                    draggable={false}
                  />
                ) : (
                  f.nom
                )}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {(logo || photos.length > 0) && (
        <div className={styles.entete}>
          {logo && (
            <span
              className={
                logoRond
                  ? styles.enteteLogoRond
                  : logoClair
                    ? `${styles.enteteLogo} ${styles.enteteLogoClair}`
                    : styles.enteteLogo
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logo} alt="" />
            </span>
          )}
          {photos.length > 0 && (
            <>
              {/* key : la bande reparaît en fondu quand l'année change. */}
              <ul key={annee} className={styles.bande} aria-label={`Photos ${annee}`}>
                {photos.slice(0, VIGNETTES_MAX).map((p, i) => (
                  <li key={p.vignette}>
                    <button
                      type="button"
                      className={styles.vignetteBande}
                      onClick={() => agrandir(i)}
                      aria-label={`Voir en grand : ${p.alt || `${nom} ${annee}`}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.vignette} alt={p.alt || `${nom} ${annee}`} loading="lazy" draggable={false} />
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className={styles.pastilleBande} onClick={() => agrandir(0)}>
                {photos.length} photo{photos.length > 1 ? "s" : ""}
              </button>
            </>
          )}
        </div>
      )}

      {annees.length === 0 && sansAnnee.length === 0 ? (
        <p className={styles.aVenir}>Sélection à venir.</p>
      ) : (
        <div className={styles.deuxColonnes}>
          {annees.length > 0 ? <RoueAnnees annees={annees} valeur={annee} onChange={setAnnee} /> : <div />}
          <div className={styles.liste}>
            {choisie && (
              <>
                <h2 className={styles.anneeTitre}>{annee}</h2>
                {choisie.blocs.map((bloc, i) => (
                  <Bloc key={i} titre={bloc.titre} entrees={bloc.entrees} liens={liens} />
                ))}
              </>
            )}
            {sansAnnee.map((s, i) =>
              s.blocs.map((bloc, j) => (
                <Bloc key={`${i}-${j}`} titre={bloc.titre} entrees={bloc.entrees} liens={liens} />
              )),
            )}

          </div>
        </div>
      )}

      <dialog
        ref={grandeRef}
        className={styles.dialogueImage}
        aria-label={grande?.alt || "Photo"}
        onClick={(e) => {
          if (e.target === e.currentTarget) refermer();
        }}
        onClose={() => setRang(null)}
      >
        {grande && (
          <figure className={styles.grande}>
            <button type="button" className={styles.fermerGrande} onClick={refermer} aria-label="Fermer">
              ×
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={grande.grand} alt={grande.alt || `${nom} ${annee}`} draggable={false} />
            {photos.length > 1 && (
              <>
                <button type="button" className={`${styles.fleche} ${styles.flecheGauche}`} onClick={() => passer(-1)} aria-label="Photo précédente">
                  ‹
                </button>
                <button type="button" className={`${styles.fleche} ${styles.flecheDroite}`} onClick={() => passer(1)} aria-label="Photo suivante">
                  ›
                </button>
              </>
            )}
            <figcaption>
              {[grande.alt, photos.length > 1 ? `${(rang ?? 0) + 1} / ${photos.length}` : ""].filter(Boolean).join(" · ")}
            </figcaption>
          </figure>
        )}
      </dialog>

      <span hidden>{nom}</span>
    </>
  );
}

function Bloc({
  titre,
  entrees,
  liens,
}: {
  titre: string;
  entrees: string[];
  liens: LiensSelection;
}) {
  return (
    <div className={styles.bloc} id={ancreProgramme(titre)}>
      {/* Tous les programmes en rouge (Sarah, 25/10). */}
      <h3 className={styles.blocTitreRouge}>{titre}</h3>
      <ul className={styles.entrees}>
        {entrees.map((e, i) => (
          <li key={i}>
            <Entree brut={e} lien={liens[e]} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/* « Titre - Auteur - Pays » : le titre et le nom deviennent des liens quand
   la fiche et le profil existent ; sinon la ligne reste telle quelle. */
function Entree({ brut, lien }: { brut: string; lien?: LienLigne }) {
  if (!lien?.projet && !lien?.membres) return <>{brut}</>;
  const l = decouperLigne(brut);
  const titreAffiche = brut.split(" - ")[0]?.trim() ?? l.titre;
  return (
    <>
      {lien.projet ? (
        <Link href={`/projet/${lien.projet}`} className={styles.lienEntree}>
          {titreAffiche}
        </Link>
      ) : (
        titreAffiche
      )}
      {l.auteur && (
        <>
          {" - "}
          {morceauxAuteurs(l.auteur).map((m, i) => {
            const id = i % 2 === 0 ? lien.membres?.[m.trim()] : undefined;
            return id ? (
              <Link key={i} href={`/membres/${id}`} className={styles.lienEntree}>
                {m}
              </Link>
            ) : (
              <Fragment key={i}>{m}</Fragment>
            );
          })}
        </>
      )}
      {l.reste && (l.reste.startsWith("(") ? ` ${l.reste}` : ` - ${l.reste}`)}
    </>
  );
}
