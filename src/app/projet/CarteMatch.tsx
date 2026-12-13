import Link from "next/link";
import type { Match, ThemesMatch } from "./match";
import styles from "./match.module.css";

const THEMES: { cle: keyof ThemesMatch; titre: string }[] = [
  { cle: "styles", titre: "Sous-genres & styles" },
  { cle: "sujets", titre: "Sujets & personnages" },
  { cle: "univers", titre: "Univers & Lieux" },
];

/**
 * La carte du match (Sarah, 23/11/2026) : le projet de la plateforme le
 * plus proche de celui de l'auteur, par les mots-clés. Un seul par projet.
 *
 *  · tant qu'il n'y a pas 3 mots dans chacun des 3 thèmes, ou pas encore de
 *    match : rien (04/12, Sarah : « les auteurs n'ont pas à savoir cela. Ils
 *    remplissent ce qu'on leur demande et verront le match ») — plus de
 *    jauge ni d'invitation ;
 *  · adhérent : le projet et les mots en commun ; la fiche et le message pour
 *    UN match par mois d'adhésion (12/12, Sarah : « une fois par mois, à
 *    chaque 7 euros, pour les adhérents seulement » — avant, chaque match
 *    ouvrait sa fiche, et on changeait ses mots-clés pour changer de match) ;
 *    les autres matchs du mois : « Voir la fiche » seul, la fiche s'ouvre
 *    avec un soleil ;
 *  · sans adhésion : les mots en commun, la vignette du match floutée par
 *    le serveur dans l'image elle-même (même verrou que les photos des
 *    talents ; une image neutre si le match n'a pas de vignette), et l'adhésion.
 *
 * Le pourcentage n'est jamais affiché : on montre les mots en commun.
 * Textes validés par Sarah le 23/11.
 */
export default function CarteMatch({
  themes,
  seuil,
  match,
  nouvelOnglet = false,
}: {
  /** Les mots choisis par thème : ceux de la base, ou ceux de l'écran pendant la saisie. */
  themes: ThemesMatch;
  seuil: number;
  match: Match | null;
  /** Dans le formulaire de la fiche : les liens s'ouvrent à côté, pour ne rien perdre de la saisie. */
  nouvelOnglet?: boolean;
}) {
  const pret = THEMES.every(({ cle }) => themes[cle] >= seuil);
  const mots = pret ? (match?.motsCommuns ?? null) : null;
  const cible = nouvelOnglet ? { target: "_blank", rel: "noopener" } : {};
  // Pas de match à montrer : pas de cadre.
  if (!mots || !match) return null;

  return (
    <section className={styles.carte} aria-labelledby="match-titre">
      <div className={styles.entete}>
        <h3 id="match-titre" className={styles.titre}>
          Le CinéMatch de ton projet
        </h3>
      </div>

      {mots && match && (
        <>
          {match.nouveau && (
            <p className={styles.nouveau}>Nouveau match : un projet encore plus proche du vôtre vient d&apos;arriver.</p>
          )}
          <div className={styles.corps}>
            {match.projet ? (
              match.projet.vignette ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className={styles.vignette} src={match.projet.vignette} alt="" />
              ) : (
                <span className={styles.vignette} aria-hidden="true" />
              )
            ) : match.vignetteFloue ? (
              // Floutée par le serveur, dans l'image elle-même : la vraie vignette n'arrive jamais ici.
              // eslint-disable-next-line @next/next/no-img-element
              <img className={styles.vignette} src={match.vignetteFloue} alt="" />
            ) : (
              <span className={`${styles.vignette} ${styles.floue}`} aria-hidden="true" />
            )}
            <div className={styles.infos}>
              {match.projet ? (
                <>
                  <strong className={styles.titreProjet}>{match.projet.titre}</strong>
                  {match.projet.tagline && <span className={styles.tagline}>{match.projet.tagline}</span>}
                </>
              ) : (
                <>
                  <span className={`${styles.ligneFloue} ${styles.ligneLongue}`} aria-hidden="true" />
                  <span className={styles.ligneFloue} aria-hidden="true" />
                </>
              )}
              <p className={styles.mots}>
                {mots.length} mot{mots.length > 1 ? "s" : ""} en commun&nbsp;: <span>{mots.join(", ")}</span>
              </p>
              {match.projet ? (
                <div className={styles.boutons}>
                  {match.ouvert ? (
                    <>
                      <Link href={`/projet/${match.projet.id}`} className={styles.bouton} {...cible}>
                        Voir la fiche
                      </Link>
                      <Link href={`/mes-messages/nouveau?projet=${match.projet.id}`} className={styles.boutonPlein} {...cible}>
                        Écrire à l&apos;auteur
                      </Link>
                    </>
                  ) : match.offert ? (
                    // Le match offert du mois : des liens simples (pas de Link, qui chargerait
                    // la page d'avance et dépenserait le match du mois sans clic).
                    <>
                      <a href={`/api/projets/match-offert?projet=${match.projetId}`} className={styles.bouton} {...cible}>
                        Voir la fiche
                      </a>
                      <a
                        href={`/api/projets/match-offert?projet=${match.projetId}&vers=message`}
                        className={styles.boutonPlein}
                        {...cible}
                      >
                        Écrire à l&apos;auteur
                      </a>
                    </>
                  ) : (
                    // Le match du mois a déjà servi : la fiche, comme pour tout membre (elle s'ouvre avec un soleil).
                    <Link href={`/projet/${match.projet.id}`} className={styles.bouton} {...cible}>
                      Voir la fiche
                    </Link>
                  )}
                </div>
              ) : (
                <>
                  <p className={styles.texte}>Adhère pour découvrir ce projet et écrire à son auteur.</p>
                  <div className={styles.boutons}>
                    <Link href="/adhesion" className={styles.boutonPlein} {...cible}>
                      Adhérer
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
