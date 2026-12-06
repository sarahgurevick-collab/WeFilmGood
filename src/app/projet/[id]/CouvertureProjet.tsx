import type { ReactNode } from "react";
import Bandeau from "@/components/Bandeau";
import { GRAVITY } from "@/lib/gravity-textes";
import { PACKS_SOLEILS, prixPackCentimes } from "@/lib/soleils-paiement";
import type { EtatGravity } from "./BarreGravity";
import FeuilleSoleils from "./FeuilleSoleils";
import { basculerFavori, ouvrirAvecGravity } from "./gravity-actions";
import styles from "./couverture.module.css";

const COEUR = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z" />
  </svg>
);

const PACKS = PACKS_SOLEILS.map((p) => ({
  nombre: p.nombre,
  prixSans: (prixPackCentimes(p.nombre, false) ?? 0) / 100,
  prixAvec: (prixPackCentimes(p.nombre, true) ?? 0) / 100,
}));

/**
 * La couverture de la fiche projet (06/12/2026, Sarah, d'après la maquette
 * « Devadasi en orbite ») : l'image du projet en grand, et en bas le titre
 * (label en exposant), les repères en une ligne grise, la tagline, les
 * partenariats en rouge, le bouton du soleil et le cœur. Le ruban
 * « Sélectionné » barre le coin. En bas, « ↓ Logline » rebondit trois fois
 * à l'arrivée et mène à la suite.
 *
 * Sans adhésion (FicheFermee), pas de titre ni de repères : la règle
 * anti-siphonnage du 12/11 ne montre que l'image et la tagline.
 */
export type PropsContenu = {
  projetId: string;
  titre?: ReactNode;
  apresTitre?: ReactNode;
  reperes?: ReactNode;
  /** Lignes discrètes sous les repères (ancien titre, nombre de vues). */
  sous?: ReactNode;
  tagline?: ReactNode;
  partenariats?: ReactNode;
  /** null : pas de bouton (sa fiche, son équipe, l'administration). */
  soleil: { gravity: EtatGravity; nombre: number } | null;
  adherent: boolean;
  /** null : pas de cœur (sans adhésion, ou sa fiche). */
  favori: boolean | null;
};

/**
 * Le bas de la couverture : titre (label en exposant), repères, tagline,
 * partenariats, bouton du soleil et cœur. Posé dans la scène de la fiche
 * (TambourProjet), ou seul dans CouvertureProjet (fiche fermée).
 */
export function ContenuCouverture({
  projetId,
  titre,
  apresTitre,
  reperes,
  sous,
  tagline,
  partenariats,
  soleil,
  adherent,
  favori,
}: PropsContenu) {
  const g = soleil?.gravity;
  return (
    <div className={styles.bas}>
    {titre && (
      <h1 className={styles.titre}>
        {titre}
        {apresTitre}
      </h1>
    )}
    {reperes && <p className={styles.reperes}>{reperes}</p>}
    {sous}
    {tagline && <p className={styles.tagline}>{tagline}</p>}
    {partenariats}

    {(soleil || favori !== null) && (
      <div className={styles.actions}>
        {g && (g.etat === "disponible" || g.etat === "pack") && (
          <form action={ouvrirAvecGravity} className={styles.formSoleil}>
            <input type="hidden" name="projet" value={projetId} />
            <button type="submit" className={styles.soleil}>
              {GRAVITY.couverture.ouvrirAvec}
              <span className={styles.pastille}>
                <span className={styles.astre} aria-hidden="true">☀</span>
                {soleil!.nombre}
              </span>
              <span className={styles.cache}> soleil{soleil!.nombre > 1 ? "s" : ""}</span>
            </button>
          </form>
        )}
        {g && (g.etat === "utilise" || g.etat === "sans_adhesion") && (
          <FeuilleSoleils
            adherent={adherent}
            libelle={adherent ? GRAVITY.couverture.plusDeSoleils : GRAVITY.couverture.packsSoleils}
            packs={PACKS}
          />
        )}
        {favori !== null && (
          <form action={basculerFavori}>
            <input type="hidden" name="projet" value={projetId} />
            <button
              type="submit"
              className={`${styles.coeur} ${favori ? styles.coeurPlein : ""}`}
              aria-label={favori ? GRAVITY.favoris.retirer : GRAVITY.favoris.ajouter}
              title={favori ? GRAVITY.favoris.retirer : GRAVITY.favoris.ajouter}
            >
              {COEUR}
            </button>
          </form>
        )}
      </div>
    )}
    {g && (g.etat === "disponible" || g.etat === "pack") && <p className={styles.ouvre}>{GRAVITY.ceQuiSOuvre}</p>}
    {g?.etat === "utilise" && <p className={styles.ouvre}>{GRAVITY.couverture.revientDemain}</p>}
    {g?.etat === "sans_adhesion" && <p className={styles.ouvre}>{GRAVITY.couverture.ilTeFautUnSoleil}</p>}
    {g?.etat === "ouvert" && (
      <p className={styles.ouvre}>
        {GRAVITY.ouvertLe}{" "}
        {new Date(g.le).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" })}
      </p>
    )}
  </div>
  );
}

export default function CouvertureProjet({
  image,
  bandeau,
  suite,
  ...contenu
}: PropsContenu & {
  image: string | null;
  bandeau?: string | null;
  /** Le libellé de la flèche du bas, ou rien s'il n'y a pas de suite. */
  suite?: string;
}) {
  return (
    <section className={styles.couv}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className={styles.fond} />
      ) : (
        <div className={`${styles.fond} ${styles.sansImage}`} />
      )}
      <div className={styles.voile} />
      <Bandeau valeur={bandeau ?? null} grand />

      <ContenuCouverture {...contenu} />

      {suite && (
        <a href="#suite" className={styles.suite}>
          <span className={styles.fleche} aria-hidden="true">↓</span> {suite}
        </a>
      )}
    </section>
  );
}
