import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CINECRUSH_MESSAGE_ATTENTE,
  CINECRUSH_OUVERT,
  CINEFAN_MONTRE,
  PROJET_ESSAI_CINECRUSH,
} from "@/lib/cinecrush-ouvert";
import CaseEmailAvion from "@/components/CaseEmailAvion";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { photoMiniature } from "@/lib/photo";
import { clientCartes, clientProfils, createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import Chrono from "../cinecrush/Chrono";
import ArcAvis, { type AvisArc } from "./ArcAvis";
import { nombreDeCinefans } from "./compte";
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
 * Aucun texte nouveau : les mots viennent de la page CinéCrush.
 *
 * LA VITRINE (26/12/2026, Sarah : « On ne voit pas les vidéos sans être
 * inscrit. Donc ce qui doit être visible, c'est la page CinéFan », « on voit
 * toutes les personnes qui interagissent »). Avec CINEFAN_MONTRE, la page
 * s'ouvre à tous, même sans compte :
 * - chacun signe de son PRÉNOM seul, pro comme CinéFan, sans métier (« Le pro
 *   comme le CinéFan : on ne voit que le prénom », « il est mélangé aux
 *   CinéFan donc on ne le reconnaît pas ») ;
 * - le portrait est une MINIATURE faite par le serveur (photoMiniature) : la
 *   photo nette ne quitte pas le serveur par cette page ;
 * - le visiteur a la case « Rejoins les CinéFans » à la place du bouton ;
 * - avant le lancement du CinéCrush, les avis sont les sept EXEMPLES, marqués
 *   comme tels, sous le message d'attente de la page CinéCrush et le faux
 *   projet « Coming Soon ». Aucun vrai projet, aucun vrai avis d'essai.
 * L'administration voit cette page du visiteur avec /cinefan?apercu=1, et
 * garde /cinefan?exemple=1 pour juger les arcs avec les avis fictifs.
 */

/** La phrase de Sarah, la même que sur la page CinéCrush. */
const ACCROCHE =
  "Le chrono est lancé ! Ce StoryPitch mérite toute ton attention : tu as une semaine pour le découvrir. Laisse un avis en commentaires : ce sont de véritables tremplins magiques pour propulser les histoires !";

/** Avis fictifs : la vitrine d'avant le lancement, et ?exemple=1 pour l'administration. */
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
  searchParams: Promise<{ exemple?: string; apercu?: string }>;
}) {
  const { exemple, apercu } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: administre } = user ? await supabase.rpc("is_admin") : { data: false };
  const estAdmin = administre === true;

  // Tant que la vitrine n'est pas ouverte : l'administration seulement.
  if (!CINEFAN_MONTRE && !estAdmin) redirect("/");

  // La page du visiteur : sans compte, ou l'administration avec ?apercu=1.
  const commeVisiteur = !user || (estAdmin && apercu === "1");
  // Avant le lancement, personne d'autre que l'administration ne voit les
  // semaines d'essai : la page montre le faux projet et les avis d'exemple.
  const avantLancement = !CINECRUSH_OUVERT && (!estAdmin || apercu === "1");

  // Un visiteur n'a aucun droit dans la base : c'est le serveur qui lit pour
  // lui, et la page n'envoie que ce qui est écrit plus bas.
  const admin = createAdminClient();
  const lecteur = user ? supabase : (admin ?? supabase);
  const cinefans = await nombreDeCinefans();

  let avis: AvisArc[] = [];
  let enCours: Crush | null = null;
  let projetEssai: { title: string; tagline: string | null } | null = null;
  let finMs: number | null = null;
  let semainesPassees = 0;
  let totalAvis = 0;

  if (avantLancement) {
    const { data } = admin
      ? await admin
          .from("projects")
          .select("title, tagline")
          .eq("id", PROJET_ESSAI_CINECRUSH)
          .maybeSingle<{ title: string; tagline: string | null }>()
      : { data: null };
    projetEssai = data ?? null;
  } else {
    const [{ data: dimanche }, { data: fin }, { data: crushs }, total] = await Promise.all([
      lecteur.rpc("dimanche_de_la_semaine").returns<string>(),
      lecteur.rpc("cinecrush_fin_de_semaine").returns<string>(),
      clientCartes(lecteur)
        .from("cinecrush")
        .select("id, semaine, project:projects(id, title, tagline)")
        .order("semaine", { ascending: true })
        .returns<Crush[]>(),
      // Un compte seulement, rien de nominatif.
      admin
        ? admin.from("cinecrush_commentaires").select("id", { count: "exact", head: true }).eq("statut", "publie")
        : Promise.resolve({ count: null }),
    ]);

    const dimancheEnCours = dimanche as unknown as string;
    finMs = fin ? Date.parse(fin as unknown as string) : null;
    const passes = (crushs ?? []).filter((c) => c.project && c.semaine <= dimancheEnCours);
    semainesPassees = passes.length;
    totalAvis = total.count ?? 0;
    enCours = passes.find((c) => c.semaine === dimancheEnCours) ?? null;

    // Les avis de la semaine : les plus récents d'abord, sans les réponses.
    type Ligne = { id: string; auteur_id: string; contenu: string; cree_le: string };
    const { data: lignes } = enCours
      ? await lecteur
          .from("cinecrush_commentaires")
          .select("id, auteur_id, contenu, cree_le")
          .eq("cinecrush_id", enCours.id)
          .eq("statut", "publie")
          .is("parent_id", null)
          .order("cree_le", { ascending: false })
          .returns<Ligne[]>()
      : { data: [] as Ligne[] };

    // Prénom et miniature des signataires : lus par le serveur (0258). Le nom
    // de famille, le métier et la photo nette ne partent pas vers le navigateur.
    const ids = [...new Set((lignes ?? []).map((l) => l.auteur_id))];
    const { data: profils } = ids.length
      ? await clientProfils(lecteur).from("profiles").select("id, first_name, full_name, avatar_url").in("id", ids)
      : { data: [] };
    type Profil = { id: string; first_name: string | null; full_name: string | null; avatar_url: string | null };
    const profilDe = new Map(((profils ?? []) as Profil[]).map((p) => [p.id, p]));
    const prenomDe = (p: Profil | undefined) =>
      p?.first_name?.trim() || p?.full_name?.trim().split(/\s+/)[0] || "Un membre";

    avis = (lignes ?? []).map((l) => ({
      id: l.id,
      nom: prenomDe(profilDe.get(l.auteur_id)),
      photo: photoMiniature(profilDe.get(l.auteur_id)?.avatar_url),
      texte: l.contenu,
      quand: quand(l.cree_le),
    }));
  }

  const modeExemple = avantLancement || (estAdmin && exemple === "1");
  if (modeExemple) avis = EXEMPLES;

  // Avant le lancement, les seuls chiffres vrais : le nombre de CinéFans.
  const chiffres = avantLancement
    ? [{ valeur: cinefans ?? 0, libelle: "CinéFans" }]
    : [
        { valeur: cinefans ?? 0, libelle: "CinéFans" },
        { valeur: modeExemple ? EXEMPLES.length : totalAvis, libelle: "avis" },
        { valeur: semainesPassees, libelle: "CinéCrush" },
      ];

  return (
    <PageShell title="CinéFan" enTeteAnime connecte={!!user}>
      {avantLancement ? (
        CINECRUSH_MESSAGE_ATTENTE.map((paragraphe) => (
          <p key={paragraphe} className={styles.intro}>
            {paragraphe}
          </p>
        ))
      ) : (
        <p className={styles.intro}>{ACCROCHE}</p>
      )}

      {modeExemple && (
        <p className={styles.exemple}>
          {avantLancement ? "Exemple : ces avis sont fictifs." : "Exemple : ces avis sont fictifs, toi seule les vois."}
        </p>
      )}

      <div className={styles.bloc}>
        <ArcAvis avis={avis} chiffres={chiffres}>
          {avantLancement ? (
            projetEssai && (
              <>
                <h2 className={styles.titre}>
                  <Link href="/cinecrush">{projetEssai.title}</Link>
                </h2>
                {projetEssai.tagline && <p className={styles.tagline}>{projetEssai.tagline}</p>}
              </>
            )
          ) : enCours ? (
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

        {commeVisiteur ? (
          // Le visiteur laisse son adresse ici, comme côté CinéFan de l'accueil.
          <div className={styles.rejoindre}>
            <CaseEmailAvion
              label={
                <>
                  Rejoins
                  <br />
                  les CinéFans
                </>
              }
              avionAttend
              exemple="rejoinsnous@exemple.com"
              next="/cinecrush"
              hauteur={56}
              lettre={0.27}
              cinefan
              fete
            />
          </div>
        ) : (
          enCours && (
            <Link href="/cinecrush#commentaires" className={styles.bouton}>
              Publier mon avis
            </Link>
          )
        )}
      </div>

      {estAdmin && apercu !== "1" && (
        <p className={formStyles.hint}>
          Admin : <Link href="/cinefan?apercu=1">voir la page comme un visiteur</Link>
          {!modeExemple && avis.length === 0 && (
            <>
              {" "}
              · <Link href="/cinefan?exemple=1">voir la page avec des avis d&apos;exemple</Link>
            </>
          )}
          .
        </p>
      )}
    </PageShell>
  );
}
