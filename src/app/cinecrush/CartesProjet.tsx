import type { ReactNode } from "react";
import Link from "next/link";
import { prenomAvantNom } from "@/lib/nom-realisateur";
import styles from "./semaine.module.css";

export type CartePersonnage = { id: string; nom: string; portrait: string | null; cadrage?: string; infos: string };
export type CarteFilm = { titre: string; annee: number | null; realisateur: string | null; affiche: string | null };

/**
 * Sous le lecteur du CinéCrush (27/12/2026, Sarah) : les personnages
 * (« importants ») et les films qui ont inspiré l'auteur, en cartes — une
 * image, un titre, une ligne. Un personnage mène à sa place sur la fiche
 * projet, où se regardent et se déposent les ComedyPitchs.
 */
export default function CartesProjet({
  projetId,
  personnages,
  films,
  sousPersonnages,
  decors,
}: {
  projetId: string;
  personnages: CartePersonnage[];
  films: CarteFilm[];
  /** Sous les cartes des personnages : les boutons de dépôt (maquette de Sarah, 30/12/2026). */
  sousPersonnages?: ReactNode;
  /** Les décors du projet et le bouton « Proposer un décor » (02/01/2027, Sarah). */
  decors?: ReactNode;
}) {
  return (
    <>
      {personnages.length > 0 && (
        <section className={styles.bloc}>
          <h3 className={styles.blocTitre}>Personnages</h3>
          <ul className={styles.cartes}>
            {personnages.map((p) => (
              <li key={p.id}>
                <Link href={`/projet/${projetId}?personnage=${p.id}`} className={styles.carte}>
                  {p.portrait ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.portrait} alt="" className={styles.carteImage} style={{ objectPosition: p.cadrage }} />
                  ) : (
                    <span className={styles.carteImage} aria-hidden="true" />
                  )}
                  <span className={styles.carteTexte}>
                    <b>{p.nom}</b>
                    {p.infos && <span>{p.infos}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {sousPersonnages}
        </section>
      )}
      {films.length > 0 && (
        <section className={styles.bloc}>
          <h3 className={styles.blocTitre}>
            {/* 30/12 (Sarah) : « Sources d'inspiration », sans le nombre (avant : « 3 films d'inspiration »). */}
            Sources d&apos;inspiration
          </h3>
          <ul className={styles.cartes}>
            {films.map((f) => (
              <li key={f.titre}>
                <div className={styles.carte}>
                  {f.affiche ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={f.affiche} alt="" className={styles.carteImage} />
                  ) : (
                    <span className={styles.carteImage} aria-hidden="true" />
                  )}
                  <span className={styles.carteTexte}>
                    <b>{f.titre}</b>
                    <span>{[prenomAvantNom(f.realisateur), f.annee].filter(Boolean).join(" · ")}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {decors && (
        <section className={styles.bloc}>
          <h3 className={styles.blocTitre}>Décors &amp; lieux</h3>
          {decors}
        </section>
      )}
    </>
  );
}
