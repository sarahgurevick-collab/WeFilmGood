import formStyles from "@/components/form.module.css";
import { createClient } from "@/lib/supabase/server";
import { apercuCineMatch } from "@/app/cinevibe/actions";
import BoutonEnregistrer from "@/app/cinevibe/BoutonEnregistrer";
import BrouillonCineMatch from "@/app/cinevibe/BrouillonCineMatch";
import MatchFlouVisiteur from "@/app/cinevibe/MatchFlouVisiteur";
import TambourCineMatch, { type QuestionTambour } from "@/app/cinevibe/TambourCineMatch";
import TambourMembre from "@/app/cinevibe/TambourMembre";
import { joliLibelle, reponsesVerrouillees } from "@/lib/cinematch-constantes";
import styles from "../profil.module.css";

type Question = { key: string; label_fr: string; kind: string; position: number };
type Option = { question_key: string; option_slug: string; label_fr: string; position: number };

/**
 * Les vingt questions prêtes pour le tambour (06/12/2026) : la liste, les
 * réponses des autres pour le champ libre, la réponse déjà donnée et son
 * verrou. Partagé par le questionnaire et la ligne CinéVibe de « Mon profil ».
 */
export async function questionsDuTambour(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string | undefined,
  questionsMatchees: string[] = [],
): Promise<QuestionTambour[]> {
  const [{ data: profil, error: erreurProfil }, { data: questions }, { data: options }, { data: suggestions }, { data: libelles }] =
    await Promise.all([
      userId
        ? supabase
            .from("profiles")
            .select("personality_answers, personality_locked_at, personality_unlocked_at")
            .eq("id", userId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase.from("personality_questions").select("key, label_fr, kind, position").order("position"),
      supabase
        .from("personality_options")
        .select("question_key, option_slug, label_fr, position")
        .order("position"),
      // Les réponses libres déjà données par d'autres (au moins deux
      // personnes, jamais nominatif), proposées en tapant dans le champ
      // (21/10, Sarah) : voir la migration 0179.
      supabase.rpc("suggestions_portrait"),
      // Les libellés posés, même pour une réponse donnée une seule fois.
      supabase.from("personality_libre_libelles").select("question_key, texte, libelle"),
    ]);

  // Des réponses illisibles ne s'affichent pas vides : on s'arrête là.
  if (erreurProfil) throw new Error(`Réponses CinéVibe illisibles : ${erreurProfil.message}`);
  const reponses = ((profil as { personality_answers?: unknown } | null)?.personality_answers ?? {}) as Record<
    string,
    string
  >;
  // Une réponse donnée est verrouillée une fois le CinéVibe refermé avec
  // assez de réponses (06/12), sauf déverrouillage de l'administration.
  const verrouille = reponsesVerrouillees(
    profil as { personality_locked_at?: string | null; personality_unlocked_at?: string | null } | null,
  );
  // Les réponses libres sont stockées sous une forme de comparaison
  // (« incompris ») ; on affiche leur libellé (« L'Incompris », table
  // personality_libre_libelles, migration 0185), sinon une majuscule au début.
  // Ce qui est recopié dans le champ repasse en forme de comparaison à
  // l'enregistrement (déclencheur).
  type Suggestion = { question_key: string; texte: string; libelle: string };
  const libelleDe = (key: string, texte: string) =>
    ((libelles ?? []) as Suggestion[]).find((s) => s.question_key === key && s.texte === texte)?.libelle ??
    ((suggestions ?? []) as Suggestion[]).find((s) => s.question_key === key && s.texte === texte)?.libelle ??
    joliLibelle(texte);

  return ((questions ?? []) as Question[]).map((q) => {
    const r = reponses[q.key] ?? "";
    const libre = r.startsWith("autre:");
    return {
      key: q.key,
      label: q.label_fr,
      // Une question libre (le dîner avec l'hôte idéal) n'a aucune option :
      // pas de menu « Choisir… » vide (Sarah, 08/11/2026).
      libre: q.kind === "libre",
      options: ((options ?? []) as Option[])
        .filter((o) => o.question_key === q.key)
        .map((o) => ({ slug: o.option_slug, label: o.label_fr })),
      suggestions: ((suggestions ?? []) as Suggestion[]).filter((s) => s.question_key === q.key).map((s) => s.libelle),
      liste: r && !libre ? r : "",
      texteLibre: libre ? libelleDe(q.key, r.slice("autre:".length)) : "",
      verrouillee: verrouille && !!r,
      matchee: questionsMatchees.includes(q.key),
    };
  });
}

/**
 * Les vingt questions « si j'étais… » de CinéVibe (le portrait chinois de
 * WFG 1). Chaque question propose une liste, et un champ libre pour répondre
 * autre chose (enregistré « autre:… », comme les réponses reprises de WFG 1).
 *
 * Le même formulaire sert au bloc 3 du profil (/profil/cinevibe) et à la page
 * CinéVibe du Menu (/cinevibe), ouverte à tout compte connecté, même
 * réduit à une adresse email.
 *
 * `questionsMatchees` : les questions où la personne a répondu comme son
 * meilleur match prennent un cadre aux couleurs des engagements (21/10).
 *
 * Depuis le 06/12/2026, les questions tournent en tambour (TambourCineMatch).
 *
 * Sans `userId` (visiteur sans compte), le formulaire mène au meilleur
 * match puis à la demande d'adresse email ; ses réponses sont gardées dans
 * son navigateur le temps qu'il termine.
 */
export default async function QuestionnaireCineMatch({
  userId,
  questionsMatchees = [],
}: {
  userId?: string;
  questionsMatchees?: string[];
}) {
  const supabase = await createClient();
  const questions = await questionsDuTambour(supabase, userId, questionsMatchees);
  const intro = (
    <p className={styles.portraitIntro}>
      Le principe du portrait chinois consiste à définir une personne en l&apos;associant
      à des métaphores, à travers une série de questions rituelles.
    </p>
  );

  // Membre connecté : tout s'enregistre seul, sans bouton (13/12, Sarah).
  if (userId) {
    return (
      <div className={formStyles.form} style={{ marginTop: 24 }}>
        <div className={styles.portrait}>
          {intro}
          <TambourMembre questions={questions} />
        </div>
      </div>
    );
  }

  return (
    <form className={formStyles.form} action={apercuCineMatch} style={{ marginTop: 24 }}>
      <BrouillonCineMatch />
      <MatchFlouVisiteur />
      <div className={styles.portrait}>
        {intro}
        <TambourCineMatch questions={questions} />
      </div>

      <div className={styles.pied}>
        {/* « Enregistrer », à droite (01/11, Sarah). */}
        <BoutonEnregistrer />
      </div>
    </form>
  );
}
