import PageShell from "@/components/PageShell";
import { SOUTIENS_CINEASTES } from "@/data/soutiensCineastes";
import { photoNette } from "@/lib/photo";
import { ponctuationCollee } from "@/lib/ponctuation";
import { createClient } from "@/lib/supabase/server";
import styles from "./page.module.css";

/**
 * Tous les témoignages à lire d'un coup (18/12/2026, Sarah : « si on clique
 * dessus, on pourrait tous les lire pour voir que c'est pas du pipo »).
 * On y arrive par le lien « 178 témoignages » sous la sphère de l'accueil.
 *
 * En haut, les huit cinéastes qui soutiennent WeFilmGood, signés ; dessous,
 * les témoignages des membres, anonymes comme dans la sphère (04/11) : la
 * photo, sans le nom, qui ne quitte pas le serveur.
 *
 * Ouverte aux visiteurs : ce sont eux qu'elle doit convaincre. La page
 * /temoignages du Menu, elle, sert à écrire le sien.
 */
export const metadata = { title: "Ils témoignent" };

/* Le métier sous la photo, sans le nom (18/12, Sarah : « Oui, affiche le
   métier sous chaque photo. Elle reste anonyme »). */
const METIERS: Record<string, string> = { auteur: "Auteur", producteur: "Producteur", talent: "Talent" };

/**
 * Le prénom seul (18/12, Sarah : « Oui, le prénom ») : le nom de famille ne
 * quitte pas le serveur. Le prénom est le premier mot du nom, sauf écrit
 * « NOM Prénom » ; il est remis en forme (« JEAN-FRANÇOIS » → « Jean-François »).
 */
function prenomDe(nom: string | null): string | null {
  const mots = (nom ?? "").trim().split(/\s+/).filter(Boolean);
  if (mots.length === 0) return null;
  const enMajuscules = (m: string) => m.length > 2 && m === m.toUpperCase() && m !== m.toLowerCase();
  const brut = mots.length > 1 && enMajuscules(mots[0]) && !enMajuscules(mots[1]) ? mots[1] : mots[0];
  return brut
    .toLocaleLowerCase("fr-FR")
    .replace(/(^|[-'’])(\p{L})/gu, (_, avant: string, lettre: string) => avant + lettre.toLocaleUpperCase("fr-FR"));
}

export default async function IlsTemoignentPage() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: temoignages },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("temoignages_publics")
      .select("id, nom, avatar_url, testimonial, categorie")
      .returns<{ id: string; nom: string | null; avatar_url: string | null; testimonial: string | null; categorie: string | null }[]>(),
  ]);
  const membres = (temoignages ?? []).filter((t) => t.testimonial?.trim());

  return (
    <PageShell title="Ils témoignent" enTeteAnime connecte={!!user}>
      <ul className={styles.cineastes}>
        {SOUTIENS_CINEASTES.map((s) => (
          <li key={s.id} className={`${styles.carte} ${styles.signee}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.photo} src={s.image} alt="" loading="lazy" />
            <p className={styles.nom}>{s.nom}</p>
            <p className={styles.credits}>{s.credits}</p>
            <p className={styles.texte}>&laquo;&nbsp;{ponctuationCollee(s.citation)}&nbsp;&raquo;</p>
          </li>
        ))}
      </ul>

      <ul className={styles.membres}>
        {membres.map((t) => {
          const photo = photoNette(t.avatar_url);
          const metier = t.categorie ? METIERS[t.categorie] : undefined;
          const prenom = prenomDe(t.nom);
          return (
            <li key={t.id} className={styles.carte}>
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className={styles.photo} src={photo} alt="" loading="lazy" />
              ) : (
                <span className={`${styles.photo} ${styles.sansPhoto}`} aria-hidden="true" />
              )}
              {prenom && <p className={styles.prenom}>{prenom}</p>}
              {metier && <p className={styles.metier}>{metier}</p>}
              <p className={styles.texte}>&laquo;&nbsp;{ponctuationCollee(t.testimonial?.trim() ?? "")}&nbsp;&raquo;</p>
            </li>
          );
        })}
      </ul>
    </PageShell>
  );
}
