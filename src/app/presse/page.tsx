import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { PRESSE } from "@/data/association";
import { ARTICLES_PRESSE } from "@/data/presse";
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
 * On ne recopie pas les articles (voir src/data/presse.ts) : le bouton mène
 * à l'article chez le journal quand il est encore en ligne.
 */
export default async function PressePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Le plus récent en premier.
  const articles = [...ARTICLES_PRESSE].sort((a, b) => b.date.localeCompare(a.date));
  const logoDe = (id: string) => PRESSE.find((p) => p.article === id)?.image;

  return (
    <PageShell title="Ils parlent de nous" enTeteAnime connecte={!!user}>
      <ul className={styles.articles}>
        {articles.map((a) => {
          const logo = logoDe(a.id);
          return (
            <li key={a.id} id={a.id} className={styles.carte}>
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
              {a.lien && (
                <a href={a.lien} target="_blank" rel="noopener noreferrer" className={`${formStyles.submit} ${styles.bouton}`}>
                  Lire l’article
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </PageShell>
  );
}
