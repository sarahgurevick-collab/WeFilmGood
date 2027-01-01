import { CINECRUSH_OUVERT } from "@/lib/cinecrush-ouvert";
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Le ComedyPitch (13/11/2026 ; règles posées par Sarah le 12/11) : un
 * comédien se filme en jouant un personnage et dépose la vidéo depuis la
 * carte du personnage. La mécanique est celle du StoryPitch
 * (src/lib/videopitch.ts) ; ici, les règles propres au ComedyPitch.
 *
 * QUELS PERSONNAGES en reçoivent (la pastille verte) — jamais ceux d'un
 * projet d'animation (15/11) :
 *  - ceux de tous les auteurs, adhérents ou non (21/12, Sarah : « il y a
 *    trop peu de projets qui peuvent recevoir des comedy pitch », 46 projets
 *    seulement avec la règle du 12/11 qui les réservait aux auteurs
 *    adhérents). C'est l'auteur sans adhésion qui ne peut pas les regarder :
 *    voir QUI regarde ;
 *  - assez décrits pour être joués. Le critère n'a pas été fixé par Sarah :
 *    en attendant, une description d'au moins SEUIL_DESCRIPTION caractères,
 *    et n'importe quelle description pour le CinéCrush de la semaine.
 *
 * QUI dépose : un talent qui a coché le métier « Comédien » dans son
 * profil, et qui a ouvert le projet avec un soleil — ou n'importe quel
 * comédien sur le CinéCrush de la semaine. Règle du 13/11, ouverte à tous
 * sauf aux producteurs quelques heures le 23/11, puis rétablie le 24/11
 * (Sarah, d'après Nicolas : « nous sommes un réseau pro. Si on laisse
 * n'importe qui déposer […] cela va être n'importe quoi »). Un producteur
 * qui a aussi coché « Comédien » dépose donc.
 * L'administration peut toujours déposer (essais, vidéo reçue autrement).
 *
 * QUI regarde : ceux qui voient la fiche en entier (l'auteur, son équipe,
 * l'administration, ceux qui ont ouvert le projet), et tous les membres
 * pendant la semaine CinéCrush du projet. L'auteur et son équipe seulement
 * avec une adhésion active (21/12, Sarah : « c'est l'auteur non adhérent qui
 * ne pourrait pas le voir […] C'est aussi un intérêt de plus pour l'auteur
 * d'adhérer ») : sans elle, l'auteur lit l'annonce, pas la vidéo.
 */
export const SEUIL_DESCRIPTION = 300;

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/**
 * Le talent a-t-il coché ce métier dans son profil ? (24/11, Sarah :
 * « Uniquement un talent qui a coché "comédien" peut envoyer un ComedyPitch,
 * uniquement un talent qui a coché "compositeur" peut envoyer un MusicPitch ».)
 */
export async function aCocheLeMetier(admin: Admin, userId: string, metier: "comedien" | "compositeur"): Promise<boolean> {
  const { data } = await admin.from("profile_roles").select("role_slug").eq("profile_id", userId).eq("role_slug", metier).maybeSingle();
  return !!data;
}

/** Ce projet est-il le CinéCrush de la semaine en cours ? */
export async function estLeCinecrush(admin: Admin, projectId: string): Promise<boolean> {
  // CinéCrush fermé (12/12, Sarah) : une semaine d'essai programmée n'ouvre rien aux membres.
  if (!CINECRUSH_OUVERT) return false;
  const { data: dimanche } = await admin.rpc("dimanche_de_la_semaine");
  if (!dimanche) return false;
  const { data } = await admin
    .from("cinecrush")
    .select("project_id")
    .eq("semaine", dimanche as string)
    .eq("project_id", projectId)
    .maybeSingle();
  return !!data;
}

/**
 * Le projet accepte-t-il de nouveaux ComedyPitchs ? Oui, que son auteur
 * adhère ou non (21/12, Sarah). Jamais pour un projet d'animation (15/11,
 * Sarah) : on ne joue pas un personnage dessiné face caméra.
 */
export async function projetAccepte(admin: Admin, projet: { id: string; owner_id: string }) {
  const [cinecrush, { data: techniques }] = await Promise.all([
    estLeCinecrush(admin, projet.id),
    admin.from("projects").select("techniques").eq("id", projet.id).maybeSingle<{ techniques: string[] | null }>(),
  ]);
  const animation = (techniques?.techniques ?? []).includes("animation");
  return { cinecrush, accepte: !animation };
}

/** Ce personnage se prête-t-il à l'exercice ? */
export const assezDecrit = (description: string | null | undefined, cinecrush: boolean) => {
  const longueur = (description ?? "").trim().length;
  // Plus de barrière des 300 caractères (01/01/2027, Sarah : « Si le comédien est séduit
  // par le personnage, même avec une description insuffisante, c'est parfait ») : il
  // suffit qu'il y ait quelque chose à jouer. `cinecrush` ne change plus rien.
  void cinecrush;
  return longueur > 0;
};

export type AccesDepot = {
  personnage: { id: string; name: string; project_id: string };
  projet: { id: string; owner_id: string; title: string };
};

/**
 * La personne connectée peut-elle déposer un ComedyPitch pour ce
 * personnage ? Rend le personnage et son projet, ou null.
 */
export async function peutDeposerComedyPitch(
  supabase: SupabaseClient,
  userId: string,
  estAdmin: boolean,
  personnageId: string,
): Promise<AccesDepot | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data: personnage } = await admin
    .from("characters")
    .select("id, name, biography, project_id")
    .eq("id", personnageId)
    .maybeSingle<{ id: string; name: string; biography: string | null; project_id: string }>();
  if (!personnage) return null;
  const { data: projet } = await admin
    .from("projects")
    .select("id, owner_id, title, is_public")
    .eq("id", personnage.project_id)
    .maybeSingle<{ id: string; owner_id: string; title: string; is_public: boolean }>();
  if (!projet) return null;
  const acces = { personnage: { id: personnage.id, name: personnage.name, project_id: personnage.project_id }, projet };
  if (estAdmin) return acces;
  if (!projet.is_public) return null;

  const { cinecrush, accepte } = await projetAccepte(admin, projet);
  if (!accepte || !assezDecrit(personnage.biography, cinecrush)) return null;

  // « ouvertATous » : les sélections ouvertes à tous les talents (27/12, 0512).
  const [comedien, { data: ouverture }, { data: ouvertATous }] = await Promise.all([
    aCocheLeMetier(admin, userId, "comedien"),
    supabase.from("gravity_ouvertures").select("project_id").eq("profile_id", userId).eq("project_id", projet.id).maybeSingle(),
    supabase.rpc("projet_ouvert_a_tous", { p_project_id: projet.id }),
  ]);
  if (!comedien) return null;
  return cinecrush || ouverture || ouvertATous === true ? acces : null;
}

/**
 * Le comédien dont la vidéo a été refusée, n'a pas pu être lue ou dont
 * l'envoi s'est interrompu garde le droit de la renvoyer, même s'il ne
 * peut plus déposer (semaine du CinéCrush finie, 13/11) : l'e-mail de
 * refus le lui promet. Rend le projet du dépôt, ou null.
 */
export async function peutRenvoyerComedyPitch(userId: string, personnageId: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("videopitch_depots")
    .select("project_id, etat")
    .eq("genre", "comedypitch")
    .eq("personnage_id", personnageId)
    .eq("deposant_id", userId)
    .order("cree_le", { ascending: false })
    .limit(1)
    .maybeSingle<{ project_id: string; etat: string }>();
  return data && ["refuse", "echec", "envoi"].includes(data.etat) ? data.project_id : null;
}

export type ComedyPitchEnLigne = {
  id: string;
  personnageId: string;
  comedienId: string;
  /** Prénom seul (Sarah, 12/11). */
  prenom: string;
  vimeoId: string;
  etoiles: number;
  /** La personne connectée a déjà envoyé son étoile filante. */
  donnee: boolean;
};

async function enLigne(
  admin: Admin,
  filtre: { colonne: "project_id" | "deposant_id"; valeur: string },
  userId: string,
): Promise<(ComedyPitchEnLigne & { projectId: string })[]> {
  const { data: depots } = await admin
    .from("videopitch_depots")
    .select("id, project_id, personnage_id, deposant_id, vimeo_id, traite_le")
    .eq("genre", "comedypitch")
    .eq("etat", "valide")
    .eq(filtre.colonne, filtre.valeur)
    .order("traite_le", { ascending: true })
    .returns<{ id: string; project_id: string; personnage_id: string; deposant_id: string; vimeo_id: string | null }[]>();
  const lignes = (depots ?? []).filter((d) => d.vimeo_id);
  if (lignes.length === 0) return [];
  const [{ data: profils }, { data: etoiles }] = await Promise.all([
    admin.from("profiles").select("id, first_name, full_name").in("id", [...new Set(lignes.map((d) => d.deposant_id))]),
    admin.from("comedypitch_etoiles").select("depot_id, profile_id").in("depot_id", lignes.map((d) => d.id)),
  ]);
  const prenoms = new Map(
    (profils ?? []).map((p) => [
      p.id as string,
      ((p.first_name as string | null)?.trim() || (p.full_name as string | null)?.trim()?.split(" ")[0] || "") as string,
    ]),
  );
  return lignes.map((d) => {
    const siennes = (etoiles ?? []).filter((e) => e.depot_id === d.id);
    return {
      id: d.id,
      projectId: d.project_id,
      personnageId: d.personnage_id,
      comedienId: d.deposant_id,
      prenom: prenoms.get(d.deposant_id) ?? "",
      vimeoId: d.vimeo_id as string,
      etoiles: siennes.length,
      donnee: siennes.some((e) => e.profile_id === userId),
    };
  });
}

/** Les ComedyPitchs en ligne d'un projet. À n'appeler que pour qui a le droit de les voir. */
export async function comedypitchsDuProjet(projectId: string, userId: string) {
  const admin = createAdminClient();
  return admin ? enLigne(admin, { colonne: "project_id", valeur: projectId }, userId) : [];
}

/** Les ComedyPitchs en ligne d'un comédien, avec le nom du personnage joué (pour son profil). */
export async function comedypitchsDuComedien(comedienId: string, userId: string) {
  const admin = createAdminClient();
  if (!admin) return [];
  const lignes = await enLigne(admin, { colonne: "deposant_id", valeur: comedienId }, userId);
  if (lignes.length === 0) return [];
  const { data: personnages } = await admin.from("characters").select("id, name").in("id", lignes.map((l) => l.personnageId));
  const noms = new Map((personnages ?? []).map((p) => [p.id as string, p.name as string]));
  return lignes.map((l) => ({ ...l, personnage: noms.get(l.personnageId) ?? "" }));
}
