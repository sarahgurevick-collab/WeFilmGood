import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { PRESSE } from "@/data/association";
import Link from "next/link";
import { ARTICLES_PRESSE, scansDe } from "@/data/presse";
import { ponctuationCollee } from "@/lib/ponctuation";
import { createClient } from "@/lib/supabase/server";
import styles from "./page.module.css";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** « 2015-06-01 » → « 1er juin 2015 » ; « 2014-05 » → « mai 2014 ». */
function dateLisible(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  if (!j) return `${MOIS[m - 1]} ${a}`;
  return `${j === 1 ? "1er" : j} ${MOIS[m - 1]} ${a}`;
}

/**
 * Les articles sur la Maison des Scénaristes et WeFilmGood, tous affichés
 * d'un coup en cartes, comme la page « Ils témoignent » (18/12/2026, Sarah :
 * « reprendre le système des témoignages et tout afficher »), chacun avec le
 * logo de son journal. Avant (26/11), un article à la fois et la roue des
 * titres : étiquette presse-avant-cartes.
 *
 * Quand on a le scan de l'article, la carte en montre le début et mène à sa
 * page /presse/<id> où il se lit en entier ; sinon le bouton mène à l'article
 * chez le journal quand il est encore en ligne.
 */
export default async function PressePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // D'abord les articles que Sarah veut en haut, dans cet ordre (20/12/2026 :
  // Technikart, 20 minutes, Métro ; 22/12 : France 3 Auvergne en 4e, devant
  // Le Film français) ; puis les autres, le plus récent en premier.
  const EN_TETE = ["technikart-2014-05", "20-minutes-2014-05-19", "metro-2012-05-22", "france-3-auvergne-2015-02-02"];
  const rang = (id: string) => (EN_TETE.includes(id) ? EN_TETE.indexOf(id) : EN_TETE.length);
  const articles = [...ARTICLES_PRESSE].sort((a, b) => rang(a.id) - rang(b.id) || b.date.localeCompare(a.date));
  const logoDe = (id: string) => PRESSE.find((p) => p.article === id)?.image;

  return (
    <PageShell title="Ils parlent de nous" enTeteAnime connecte={!!user}>
      {/* Lues ligne par ligne (22/12/2026, Sarah) : trois colonnes de hauteurs
          libres, la 1re carte à gauche, la 2e au milieu, la 3e à droite, la 4e
          sous la 1re… Avant, chaque colonne descendait jusqu'au bout et un
          article du bas de la liste pouvait paraître plus haut qu'un article de
          tête. Sur écran étroit, une seule colonne, dans l'ordre (order). */}
      <div className={styles.articles}>
        {[0, 1, 2].map((col) => (
          <ul key={col} className={styles.colonne}>
            {articles.map((a, i) => {
              if (i % 3 !== col) return null;
              const logo = logoDe(a.id);
              return (
                <li key={a.id} id={a.id} className={styles.carte} style={{ order: i }}>
                  {logo && (
                    <span className={styles.logo}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={logo} alt="" loading="lazy" />
                    </span>
                  )}
                  <p className={styles.journal}>
                    {a.journal} <span>· {dateLisible(a.date)}</span>
                  </p>
                  <h2 className={styles.titre}>{ponctuationCollee(a.titre)}</h2>
                  <p className={styles.resume}>{ponctuationCollee(a.resume)}</p>
                  {a.citations?.map((c) => (
                    <blockquote key={c} className={styles.citation}>
                      «&nbsp;{c}&nbsp;»
                    </blockquote>
                  ))}
                  {a.auteur && (
                    <p className={styles.auteur}>
                      {a.entretien ? "Propos recueillis par" : "Par"} {a.auteur}
                    </p>
                  )}
                  {/* Le début du scan ; l'article entier s'ouvre sur sa page. */}
                  {a.pages && (
                    <Link href={`/presse/${a.id}`} className={styles.apercu} aria-label={`${a.journal} : lire l’article en entier`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={scansDe(a)[0]} alt="" loading="lazy" />
                    </Link>
                  )}
                  {a.pages && (
                    <Link href={`/presse/${a.id}`} className={`${formStyles.submit} ${styles.bouton}`}>
                      Lire l’article en entier
                    </Link>
                  )}
                  {a.lien && (
                    <a href={a.lien} target="_blank" rel="noopener noreferrer" className={`${formStyles.submit} ${styles.bouton}`}>
                      Lire l’article
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        ))}
      </div>
    </PageShell>
  );
}
