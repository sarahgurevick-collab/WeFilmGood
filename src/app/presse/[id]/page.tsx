import { notFound } from "next/navigation";
import PageShell from "@/components/PageShell";
import { PRESSE } from "@/data/association";
import { ARTICLES_PRESSE, scansDe } from "@/data/presse";
import { ponctuationCollee } from "@/lib/ponctuation";
import { createClient } from "@/lib/supabase/server";
import styles from "../page.module.css";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

function dateLisible(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  if (!j) return `${MOIS[m - 1]} ${a}`;
  return `${j === 1 ? "1er" : j} ${MOIS[m - 1]} ${a}`;
}

/**
 * Un article de presse en entier : le logo du journal, son nom, la date, le
 * titre, puis le scan de l'article page par page. C'est là qu'arrive le logo
 * de l'accueil quand l'article n'est plus en ligne chez le journal
 * (18/12/2026, Sarah : « directement ouvrir l'article quand on clique, ne pas
 * ouvrir la page Ils parlent de nous »).
 */
export default async function ArticlePressePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = ARTICLES_PRESSE.find((x) => x.id === id);
  if (!a || !a.pages) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const logo = PRESSE.find((p) => p.article === a.id)?.image;

  return (
    <PageShell title="Ils parlent de nous" enTeteAnime connecte={!!user}>
      <article className={styles.article}>
        {logo && (
          <span className={styles.logo}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} alt="" />
          </span>
        )}
        <p className={styles.journal}>
          {a.journal} <span>· {dateLisible(a.date)}</span>
        </p>
        <h2 className={styles.titre}>{ponctuationCollee(a.titre)}</h2>
        {a.auteur && (
          <p className={styles.auteur}>
            {a.entretien ? "Propos recueillis par" : "Par"} {a.auteur}
          </p>
        )}
        <div className={styles.pagesScan}>
          {scansDe(a).map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt={`${a.journal}, page ${i + 1}`} loading={i ? "lazy" : undefined} />
          ))}
        </div>
      </article>
    </PageShell>
  );
}
