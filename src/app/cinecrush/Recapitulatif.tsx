import "server-only";

import CaseEmailAvion from "@/components/CaseEmailAvion";
import { PROJET_ESSAI_CINECRUSH } from "@/lib/cinecrush-ouvert";
import { photoMiniature } from "@/lib/photo";
import { createAdminClient } from "@/lib/supabase/admin";
import ArcAvis, { type AvisArc } from "./ArcAvis";
import Chrono from "./Chrono";
import { nombreDeCinefans } from "./compte-cinefans";
import styles from "./arcs.module.css";

/**
 * Le RÉCAPITULATIF des interactions du CinéCrush de la semaine, pour le
 * VISITEUR de la page CinéCrush (26-27/12/2026).
 *
 * Histoire. Essai du 01/12 sur une page à part, /cinefan, d'après « Creator
 * Community Arc » (21st.dev, @wrapcoders) refait à la main : deux arcs où lire
 * les avis un par un. Le 26/12, Sarah : « Il va y avoir des centaines de
 * messages », les avis se lisent dans le fil façon YouTube, et « cette
 * présentation est nécessaire pour récapituler les interactions ». Le même
 * jour : « On ne voit pas les vidéos sans être inscrit. Donc ce qui doit être
 * visible, c'est la page CinéFan ». Puis : « Avoir 2 pages ne me semble
 * pourtant pas une bonne idée », « Oui, pars sur la page unique » → la page
 * /cinefan n'existe plus, les arcs sont ce que le visiteur voit du CinéCrush.
 *
 * Ce qui est récapitulé (choix de Sarah, 26/12) : les avis, les réponses, les
 * pouces, les pays représentés, les ComedyPitch et les MusicPitch, et les avis
 * les plus appréciés en quatre portraits sur les arcs. Les réponses de
 * l'auteur et de ses invités ne sont pas mises en avant : elles se lisent
 * dans le fil. Le nombre de votes ne se voit qu'au bilan du mois.
 *
 * Chacun signe de son PRÉNOM seul, pro comme CinéFan, sans métier (« Dans
 * WFG, ce sont les pro que je protège, pas les CinéFan », « on ne voit que le
 * prénom »), avec un portrait en MINIATURE faite par le serveur. Tout est
 * compté par le serveur : seuls des nombres, et le prénom, la miniature et le
 * texte des quatre avis partent au navigateur.
 *
 * `avantLancement` : seule la semaine du faux projet « Coming Soon » se
 * récapitule. `exemple` : nombres et avis fictifs, pour l'administration.
 */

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

/** Combien d'avis parmi les plus appréciés sur les arcs (« trois ou quatre portraits »). */
const PORTRAITS = 4;

/** Nombres fictifs de ?exemple=1, pour juger le rendu : l'administration seule les voit. */
const NOMBRES_EXEMPLE = { avis: 412, reponses: 96, pouces: 1280, pays: 37, comedypitch: 5, musicpitch: 3 };

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Toutes les lignes d'une lecture, par paquets de 1 000 (la base n'en rend pas plus à la fois). */
async function toutLire<T>(lire: (de: number, a: number) => PromiseLike<{ data: T[] | null }>): Promise<T[]> {
  const tout: T[] = [];
  for (let page = 0; page < 50; page++) {
    const { data } = await lire(page * 1000, page * 1000 + 999);
    tout.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return tout;
}

/**
 * Les interactions d'un CinéCrush, comptées par le serveur. Les pays sont
 * ceux des personnes qui ont voté ou écrit : on lit qui a voté pour compter
 * les pays, jamais pour compter les votes.
 */
async function recapituler(admin: Admin, crush: Crush) {
  const publies = () =>
    admin.from("cinecrush_commentaires").select("id", { count: "exact", head: true }).eq("cinecrush_id", crush.id).eq("statut", "publie");
  const depots = (genre: "comedypitch" | "musicpitch") => {
    const q = admin
      .from("videopitch_depots")
      .select("id", { count: "exact", head: true })
      .eq("project_id", crush.project!.id)
      .eq("genre", genre)
      .eq("etat", "valide");
    // Un ComedyPitch n'est en ligne qu'une fois sa vidéo posée.
    return genre === "comedypitch" ? q.not("vimeo_id", "is", null) : q;
  };
  type AvecPays = { profil: { country: string | null } | null };
  const [avis, reponses, comedypitch, musicpitch, pouces, ecrivains, votants] = await Promise.all([
    publies().is("parent_id", null),
    publies().not("parent_id", "is", null),
    depots("comedypitch"),
    depots("musicpitch"),
    toutLire<{ commentaire_id: string }>((de, a) =>
      admin
        .from("cinecrush_pouces")
        .select("commentaire_id, avis:cinecrush_commentaires!inner(cinecrush_id, statut)")
        .eq("avis.cinecrush_id", crush.id)
        .eq("avis.statut", "publie")
        .range(de, a)
        .returns<{ commentaire_id: string }[]>(),
    ),
    toutLire<AvecPays>((de, a) =>
      admin
        .from("cinecrush_commentaires")
        .select("profil:profiles!cinecrush_commentaires_auteur_id_fkey(country)")
        .eq("cinecrush_id", crush.id)
        .eq("statut", "publie")
        .range(de, a)
        .returns<AvecPays[]>(),
    ),
    toutLire<AvecPays>((de, a) =>
      admin
        .from("cinecrush_votes")
        .select("profil:profiles(country)")
        .eq("cinecrush_id", crush.id)
        .range(de, a)
        .returns<AvecPays[]>(),
    ),
  ]);
  const pays = new Set(
    [...ecrivains, ...votants].map((l) => l.profil?.country?.trim().toUpperCase()).filter((c): c is string => !!c),
  );
  const poucesPar = new Map<string, number>();
  for (const p of pouces) poucesPar.set(p.commentaire_id, (poucesPar.get(p.commentaire_id) ?? 0) + 1);
  return {
    nombres: {
      avis: avis.count ?? 0,
      reponses: reponses.count ?? 0,
      pouces: pouces.length,
      pays: pays.size,
      comedypitch: comedypitch.count ?? 0,
      musicpitch: musicpitch.count ?? 0,
    },
    poucesPar,
  };
}

const dateCourte = (iso: string) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
const quand = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export default async function Recapitulatif({
  avantLancement,
  exemple = false,
}: {
  avantLancement: boolean;
  exemple?: boolean;
}) {
  const admin = createAdminClient();
  const cinefans = await nombreDeCinefans();
  const modeExemple = exemple;

  let enCours: Crush | null = null;
  let finMs: number | null = null;
  let nombres = { avis: 0, reponses: 0, pouces: 0, pays: 0, comedypitch: 0, musicpitch: 0 };
  let avis: AvisArc[] = [];

  if (admin) {
    const [{ data: dimanche }, { data: fin }] = await Promise.all([
      admin.rpc("dimanche_de_la_semaine"),
      admin.rpc("cinecrush_fin_de_semaine"),
    ]);
    finMs = fin ? Date.parse(fin as unknown as string) : null;
    const { data: crush } = await admin
      .from("cinecrush")
      .select("id, semaine, project:projects(id, title, tagline)")
      .eq("semaine", dimanche as unknown as string)
      .maybeSingle<Crush>();
    enCours = crush?.project && (!avantLancement || crush.project.id === PROJET_ESSAI_CINECRUSH) ? crush : null;

    if (enCours) {
      const recap = await recapituler(admin, enCours);
      nombres = recap.nombres;

      // Les avis les plus appréciés : ceux qui ont reçu le plus de pouces,
      // sans les réponses ; à égalité, le plus récent d'abord.
      const enTete = [...recap.poucesPar.entries()].sort((x, y) => y[1] - x[1]).slice(0, 40);
      type Ligne = { id: string; auteur_id: string; contenu: string; cree_le: string };
      const { data: lignes } = enTete.length
        ? await admin
            .from("cinecrush_commentaires")
            .select("id, auteur_id, contenu, cree_le")
            .in("id", enTete.map(([id]) => id))
            .eq("statut", "publie")
            .is("parent_id", null)
            .returns<Ligne[]>()
        : { data: [] as Ligne[] };
      const choisis = (lignes ?? [])
        .sort(
          (x, y) =>
            (recap.poucesPar.get(y.id) ?? 0) - (recap.poucesPar.get(x.id) ?? 0) || y.cree_le.localeCompare(x.cree_le),
        )
        .slice(0, PORTRAITS);

      // Prénom et miniature des signataires. Le nom de famille, le métier et
      // la photo nette ne partent pas vers le navigateur.
      type Profil = { id: string; first_name: string | null; full_name: string | null; avatar_url: string | null };
      const { data: profils } = choisis.length
        ? await admin
            .from("profiles")
            .select("id, first_name, full_name, avatar_url")
            .in("id", [...new Set(choisis.map((l) => l.auteur_id))])
            .returns<Profil[]>()
        : { data: [] as Profil[] };
      const profilDe = new Map((profils ?? []).map((p) => [p.id, p]));
      const prenomDe = (p: Profil | undefined) =>
        p?.first_name?.trim() || p?.full_name?.trim().split(/\s+/)[0] || "Un membre";
      avis = choisis.map((l) => ({
        id: l.id,
        nom: prenomDe(profilDe.get(l.auteur_id)),
        photo: photoMiniature(profilDe.get(l.auteur_id)?.avatar_url),
        texte: l.contenu,
        quand: quand(l.cree_le),
      }));
    }
  }

  if (modeExemple) {
    nombres = NOMBRES_EXEMPLE;
    avis = EXEMPLES.slice(0, PORTRAITS);
  }

  // Au creux des arcs : la communauté et l'ampleur de la semaine.
  const chiffres = [
    { valeur: cinefans ?? 0, libelle: "CinéFans" },
    { valeur: nombres.pays, libelle: "pays" },
    { valeur: nombres.avis, libelle: "avis" },
  ];
  // Dessous : le reste des interactions retenues par Sarah (26/12).
  const autresChiffres = [
    { valeur: nombres.reponses, libelle: "réponses" },
    { valeur: nombres.pouces, libelle: "pouces" },
    { valeur: nombres.comedypitch, libelle: "ComedyPitch" },
    { valeur: nombres.musicpitch, libelle: "MusicPitch" },
  ];

  return (
    <>
      {modeExemple && (
        <p className={styles.exemple}>Exemple : ces nombres et ces avis sont fictifs, toi seule les vois.</p>
      )}

      <div className={styles.bloc}>
        <ArcAvis avis={avis} total={nombres.avis} chiffres={chiffres} autresChiffres={autresChiffres}>
          {enCours ? (
            <>
              <p className={styles.semaine}>Semaine du {dateCourte(enCours.semaine)}</p>
              <h2 className={styles.titre}>{enCours.project!.title}</h2>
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

        {/* Le visiteur laisse son adresse ici, comme côté CinéFan de l'accueil. */}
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
      </div>
    </>
  );
}
