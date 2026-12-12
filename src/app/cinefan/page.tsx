import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CINECRUSH_OUVERT } from "@/lib/cinecrush-ouvert";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { photoNette } from "@/lib/photo";
import { clientCartes, clientProfils, createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import Chrono from "../cinecrush/Chrono";
import ArcAvis, { type AvisArc } from "./ArcAvis";
import styles from "./cinefan.module.css";

export const metadata: Metadata = { title: "CinéFan — WeFilmGood" };

/**
 * CinéFan (essai du 01/12/2026, Sarah : « Tu peux créer une page CinéFan.
 * On verra si on la garde. […] je ne sais pas comment présenter les
 * différents avis des internautes sur le projet de la semaine »).
 *
 * D'après le modèle « Creator Community Arc » (21st.dev, @wrapcoders),
 * refait à la main : deux arcs, un portrait par avis posé dessus, trois
 * chiffres au centre. Ici les arcs servent à LIRE les avis du CinéCrush de
 * la semaine : on clique un portrait, son avis s'affiche dessous ; sans
 * clic, ils défilent seuls.
 *
 * Aucun texte nouveau : les mots viennent de la page CinéCrush. La page
 * n'est pas dans le menu tant que Sarah n'a pas décidé de la garder.
 * Sans avis dans la base, l'administration peut ouvrir /cinefan?exemple=1
 * pour juger le rendu avec des avis fictifs, qu'elle seule voit.
 */

/** La phrase de Sarah, la même que sur la page CinéCrush. */
const ACCROCHE =
  "Le chrono est lancé ! Ce StoryPitch mérite toute ton attention : tu as une semaine pour le découvrir. Laisse un avis en commentaires : ce sont de véritables tremplins magiques pour propulser les histoires !";

/** Avis fictifs, montrés à l'administration seulement (?exemple=1). */
const EXEMPLES: AvisArc[] = [
  ["Camille", "J'ai été prise dès les premières secondes. On comprend tout de suite ce que veut le personnage, et on a envie de savoir s'il y arrive."],
  ["Hugo", "Le ton m'a fait sourire du début à la fin. J'irais voir ce film en salle."],
  ["Inès", "Très belle idée de départ. J'aurais aimé en savoir un peu plus sur la sœur, elle m'intrigue."],
  ["Mathieu", "Ça me rappelle des étés de mon enfance. C'est doux et drôle à la fois."],
  ["Léa", "La voix de l'auteure porte vraiment l'histoire. On sent qu'elle y tient."],
  ["Omar", "Je ne suis pas sûr d'avoir compris la fin du pitch, mais l'univers me plaît beaucoup."],
  ["Jeanne", "Un sujet qu'on voit peu au cinéma. Bravo, et bonne route à ce projet !"],
].map(([nom, texte], i) => ({ id: `exemple-${i}`, nom, photo: null, texte, quand: "exemple" }));

type Crush = {
  id: string;
  semaine: string;
  project: { id: string; title: string; tagline: string | null } | null;
};

const dateCourte = (iso: string) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
const quand = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export default async function CineFanPage({
  searchParams,
}: {
  searchParams: Promise<{ exemple?: string }>;
}) {
  const { exemple } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // CinéCrush fermé (12/12, Sarah) : la page ne s'ouvre qu'à l'administration, pour ses essais.
  if (!CINECRUSH_OUVERT) {
    const { data: administre } = user ? await supabase.rpc("is_admin") : { data: false };
    if (administre !== true) redirect("/");
  }

  if (!user) {
    return (
      <PageShell title="CinéFan" enTeteAnime connecte={false}>
        <p className={styles.intro}>{ACCROCHE}</p>
        <p className={formStyles.hint}>
          <Link href="/connexion?next=/cinefan">Connecte-toi</Link> pour découvrir le CinéCrush de la
          semaine.
        </p>
      </PageShell>
    );
  }

  const admin = createAdminClient();
  const [{ data: dimanche }, { data: fin }, { data: crushs }, { data: estAdmin }, cinefans, totalAvis] =
    await Promise.all([
      supabase.rpc("dimanche_de_la_semaine").returns<string>(),
      supabase.rpc("cinecrush_fin_de_semaine").returns<string>(),
      clientCartes(supabase)
        .from("cinecrush")
        .select("id, semaine, project:projects(id, title, tagline)")
        .order("semaine", { ascending: true })
        .returns<Crush[]>(),
      supabase.rpc("is_admin"),
      // Les trois chiffres : des comptes seulement, rien de nominatif.
      admin
        ? admin.from("profiles").select("id", { count: "exact", head: true }).eq("category", "cinephile")
        : Promise.resolve({ count: null }),
      admin
        ? admin.from("cinecrush_commentaires").select("id", { count: "exact", head: true }).eq("statut", "publie")
        : Promise.resolve({ count: null }),
    ]);

  const dimancheEnCours = dimanche as unknown as string;
  const finMs = fin ? Date.parse(fin as unknown as string) : null;
  const passes = (crushs ?? []).filter((c) => c.project && c.semaine <= dimancheEnCours);
  const enCours = passes.find((c) => c.semaine === dimancheEnCours) ?? null;

  // Les avis de la semaine : les plus récents d'abord, sans les réponses.
  type Ligne = { id: string; auteur_id: string; contenu: string; cree_le: string };
  const { data: lignes } = enCours
    ? await supabase
        .from("cinecrush_commentaires")
        .select("id, auteur_id, contenu, cree_le")
        .eq("cinecrush_id", enCours.id)
        .eq("statut", "publie")
        .is("parent_id", null)
        .order("cree_le", { ascending: false })
        .returns<Ligne[]>()
    : { data: [] as Ligne[] };

  // Nom et photo des signataires : lus par le serveur (0258), et seuls le
  // nom et la photo partent vers le navigateur.
  const ids = [...new Set((lignes ?? []).map((l) => l.auteur_id))];
  const { data: profils } = ids.length
    ? await clientProfils(supabase).from("profiles").select("id, full_name, avatar_url").in("id", ids)
    : { data: [] };
  const profilDe = new Map(
    ((profils ?? []) as { id: string; full_name: string | null; avatar_url: string | null }[]).map((p) => [p.id, p]),
  );

  const modeExemple = Boolean(estAdmin) && exemple === "1";
  const avis: AvisArc[] = modeExemple
    ? EXEMPLES
    : (lignes ?? []).map((l) => ({
        id: l.id,
        nom: profilDe.get(l.auteur_id)?.full_name ?? "Un membre",
        photo: photoNette(profilDe.get(l.auteur_id)?.avatar_url),
        texte: l.contenu,
        quand: quand(l.cree_le),
      }));

  const chiffres = [
    { valeur: cinefans.count ?? 0, libelle: "CinéFans" },
    { valeur: modeExemple ? EXEMPLES.length : (totalAvis.count ?? 0), libelle: "avis" },
    { valeur: passes.length, libelle: "CinéCrush" },
  ];

  return (
    <PageShell title="CinéFan" enTeteAnime connecte>
      <p className={styles.intro}>{ACCROCHE}</p>

      {modeExemple && (
        <p className={styles.exemple}>Exemple : ces avis sont fictifs, toi seule les vois.</p>
      )}

      <div className={styles.bloc}>
        <ArcAvis avis={avis} chiffres={chiffres}>
          {enCours ? (
            <>
              <p className={styles.semaine}>Semaine du {dateCourte(enCours.semaine)}</p>
              <h2 className={styles.titre}>
                <Link href="/cinecrush">{enCours.project!.title}</Link>
              </h2>
              {enCours.project!.tagline && <p className={styles.tagline}>{enCours.project!.tagline}</p>}
              {finMs !== null && (
                <div className={styles.chrono}>
                  <Chrono finMs={finMs} />
                </div>
              )}
            </>
          ) : (
            <p className={styles.tagline}>Pas de CinéCrush cette semaine.</p>
          )}
        </ArcAvis>

        {enCours && (
          <Link href="/cinecrush#commentaires" className={styles.bouton}>
            Publier mon avis
          </Link>
        )}
      </div>

      {Boolean(estAdmin) && !modeExemple && avis.length === 0 && (
        <p className={formStyles.hint}>
          Admin : <Link href="/cinefan?exemple=1">voir la page avec des avis d&apos;exemple</Link>.
        </p>
      )}
    </PageShell>
  );
}
