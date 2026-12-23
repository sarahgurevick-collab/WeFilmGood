import type { SupabaseClient } from "@supabase/supabase-js";
import { MIN_REPONSES } from "@/lib/cinematch-constantes";

export type Bloc = "identite" | "parcours" | "cinematch";

export const BLOCS: { cle: Bloc; numero: number; titre: string; resume: string; duree: string }[] = [
  {
    cle: "identite",
    numero: 1,
    titre: "Qui es-tu ?",
    resume: "Auteur, producteur ou talent · ta référence professionnelle (producteurs et talents) · langues parlées · ta ville et ton pays.",
    duree: "2 minutes · nécessaire pour déposer un projet",
  },
  {
    cle: "parcours",
    numero: 2,
    titre: "Ton parcours",
    resume:
      "Ton parcours · tes autres compétences · ton agent · tes réseaux.",
    duree: "3 minutes · Raconte-nous ton parcours",
  },
  {
    cle: "cinematch",
    numero: 3,
    titre: "CinéVibe",
    resume: "Ton portrait chinois : vingt questions « si j'étais… ».",
    duree: "5 minutes",
  },
];

export type Completion = {
  pourcent: number;
  /** Les intitulés des champs qui manquent pour atteindre 100 %. */
  manquants: string[];
  pourcentBloc: Record<Bloc, number>;
  fait: Record<Bloc, boolean>;
  profil: {
    full_name: string | null;
    first_name: string | null;
    category: string | null;
    validation_status: string | null;
  } | null;
};

const arrondi = (n: number, total: number) => (total === 0 ? 0 : Math.round((n / total) * 100));

/**
 * Où en est le profil. `pourcent` reste la jauge globale du sommaire
 * (dix repères) ; `pourcentBloc` détaille chaque bloc pour le pourcentage
 * affiché à côté de son titre — la réponse à « c'est bien rempli ? » du
 * bloc qu'on a sous les yeux, pas du profil entier.
 *
 *  - qui êtes-vous : photo de profil, catégorie, ville, pays, au moins une langue, et la
 *    référence professionnelle — seulement pour un producteur ou un
 *    autre talent, à qui elle est demandée ;
 *  - votre parcours : biofilmographie, au moins un métier, au moins un
 *    réseau social (les genres ne comptent plus depuis le 06/12/2026) ;
 *  - mieux vous connaître : le portrait chinois, question par question,
 *    sur le nombre réel de questions posées.
 */
export async function calculerCompletion(
  supabase: SupabaseClient,
  userId: string,
): Promise<Completion> {
  const [
    { data: profil },
    { count: metiers },
    { count: langues },
    { count: reseaux },
    { count: questionsPortrait },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "full_name, first_name, category, validation_status, avatar_url, city, country, biofilmo, website, reseaux_reponse, site_reponse, autre_metier_actif, autre_genre_actif, personality_answers, annee_naissance",
      )
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("profile_roles")
      .select("role_slug", { count: "exact", head: true })
      .eq("profile_id", userId)
      .neq("role_slug", "lecteur"),
    supabase
      .from("profile_languages")
      .select("language_code", { count: "exact", head: true })
      .eq("profile_id", userId),
    supabase
      .from("profile_social_links")
      .select("network", { count: "exact", head: true })
      .eq("profile_id", userId),
    supabase.from("personality_questions").select("key", { count: "exact", head: true }),
  ]);

  const portrait = Object.keys((profil?.personality_answers as object | null) ?? {}).length;
  const totalQuestions = questionsPortrait ?? 20;

  // « Un autre métier… » / « Un autre genre… » coché vaut réponse ; « Non »
  // aux réseaux aussi : chacun doit pouvoir atteindre 100 %. L'agent ne
  // compte pas : avoir un agent n'est pas obligatoire, et le compter
  // poussait les talents à mettre leur propre nom (Sarah, 09/10/2026).
  const metierRenseigne = (metiers ?? 0) > 0 || !!profil?.autre_metier_actif;
  // Les genres de prédilection ne comptent plus (06/12/2026, Sarah : « cela
  // ne sert à rien », « redondant avec le CinéVibe ») : la ligne est
  // retirée de « Mon profil », les réponses restent en base.
  const reseauxRenseignes = profil?.reseaux_reponse === false || (reseaux ?? 0) > 0;

  // Un auteur n'a pas de référence à fournir : son site est une question
  // oui/non comme l'agent.
  const siteRenseigne =
    profil?.category === "auteur" ? profil?.site_reponse === false || !!profil?.website : !!profil?.website;

  // Chaque repère porte l'intitulé du champ dans « Mon profil » : la bulle
  // de CinéVibe dit au membre ce qui lui manque (Sarah, 16/11/2026).
  // Un CinéFan (07/12/2026, Sarah) a son propre profil, sans rien du
  // métier : sa jauge ne compte que ce qu'on lui demande.
  const reperes: [boolean, string][] = profil?.category === "cinephile" ? [
    [!!profil?.avatar_url, "Photo de profil"],
    [!!profil?.first_name?.trim(), "Prénom"],
    [!!profil?.city, "Ville"],
    [!!profil?.country, "Pays"],
    [!!profil?.annee_naissance, "Année de naissance"],
    [portrait >= MIN_REPONSES, "CinéVibe"],
  ] : [
    // La photo compte dans la jauge depuis le 17/11/2026 (Sarah) : sans
    // elle, le profil n'est pas complet.
    [!!profil?.avatar_url, "Photo de profil"],
    [!!profil?.category, "Je suis…"],
    [!!profil?.city, "Ville"],
    [!!profil?.country, "Pays"],
    [!!profil?.biofilmo, "Ton parcours"],
    [siteRenseigne, profil?.category === "auteur" ? "Site internet" : "Ta référence professionnelle"],
    [metierRenseigne, "Mes autres compétences"],
    [(langues ?? 0) > 0, "Langues parlées"],
    [portrait >= MIN_REPONSES, "CinéVibe"],
  ];
  const manquants = reperes.filter(([fait]) => !fait).map(([, intitule]) => intitule);
  const pourcent = Math.round(((reperes.length - manquants.length) / reperes.length) * 100);

  // La référence professionnelle ne compte que pour un producteur ou un
  // autre talent : un auteur n'a rien à prouver, et ne devrait jamais
  // plafonner à 80 % faute d'un champ qui ne le concerne pas.
  const doitProuver = profil?.category === "producteur" || profil?.category === "talent";
  const criteresIdentite = [
    !!profil?.avatar_url,
    !!profil?.category,
    !!profil?.city,
    !!profil?.country,
    (langues ?? 0) > 0,
    ...(doitProuver ? [!!profil?.website] : []),
  ];

  const criteresParcours = [
    !!profil?.biofilmo,
    ...(profil?.category === "auteur" ? [siteRenseigne] : []),
    metierRenseigne,
    reseauxRenseignes,
  ];

  return {
    pourcent,
    manquants,
    pourcentBloc: {
      identite: arrondi(criteresIdentite.filter(Boolean).length, criteresIdentite.length),
      parcours: arrondi(criteresParcours.filter(Boolean).length, criteresParcours.length),
      cinematch: arrondi(portrait, totalQuestions),
    },
    fait: {
      identite: !!profil?.category,
      parcours: !!profil?.biofilmo || !!profil?.website || metierRenseigne,
      cinematch: portrait > 0,
    },
    profil: profil
      ? {
          full_name: profil.full_name,
          first_name: profil.first_name,
          category: profil.category,
          validation_status: profil.validation_status,
        }
      : null,
  };
}
