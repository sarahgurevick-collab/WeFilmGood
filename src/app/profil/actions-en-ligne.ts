"use server";

import { PAYS } from "@/lib/pays";
import { createClient } from "@/lib/supabase/server";
import { enregistrerReponses, verrouillerSiAssez, type ReponseTambour } from "./cinematch-reponses";
import { METIERS_D_AUTEUR, METIERS_PREMIERS, METIERS_TOUS } from "./metiers";
import { TRANCHES_AGE } from "./tranches-age";

/**
 * « Mon profil » rempli sur place (06/12/2026, Sarah : « plus simple et
 * surtout mieux sur téléphone », sur le modèle de « Mes projets »). Chaque
 * champ s'enregistre seul, quand on en sort ; seul « Je suis… » garde un
 * bouton pour un producteur ou un autre talent, parce qu'il passe le profil
 * en validation par l'équipe. Mêmes règles et mêmes messages que les
 * anciens formulaires (actions.ts), mais un champ à la fois.
 */
export type Retour = { ok: boolean; message?: string };

const CATEGORIES = ["auteur", "producteur", "talent"];

async function membre() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

const avecHttps = (v: string | null) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v);

/** Enregistré : la page se rafraîchit d'elle-même (router.refresh). */
function fini(): Retour {
  return { ok: true };
}

export type ChampProfil =
  | "first_name"
  | "last_name"
  | "biofilmo"
  | "societe"
  | "city"
  | "country"
  | "phone"
  | "agent_name"
  | "site"
  | "linkedin"
  | "imdb"
  | "annee_naissance";

export async function enregistrerChampProfil(champ: ChampProfil, valeur: string): Promise<Retour> {
  const { supabase, user } = await membre();
  if (!user) return { ok: false, message: "Connexion requise." };
  const v = String(valeur ?? "").trim();
  const maintenant = new Date().toISOString();

  const { data: profil } = await supabase
    .from("profiles")
    .select("first_name, last_name, category")
    .eq("id", user.id)
    .maybeSingle();

  let maj: Record<string, unknown> | null = null;
  switch (champ) {
    case "annee_naissance": {
      // Le profil du CinéFan (07/12, Sarah : « Son âge est important ») : on
      // garde l'année, l'âge se calcule. Vide = effacée.
      if (profil?.category !== "cinephile") return { ok: false };
      if (!v) {
        maj = { annee_naissance: null };
        break;
      }
      const annee = Number(v);
      if (!/^\d{4}$/.test(v) || annee < 1900 || annee > new Date().getFullYear()) {
        return { ok: false, message: "Indique une année sur quatre chiffres." };
      }
      // Adultes seulement pour l'instant (07/12, Sarah : « laisse les mineurs
      // de côté pour l'instant, on ne fait que les adultes »). On ne connaît
      // que l'année : celui qui a 18 ans dans l'année passe.
      if (new Date().getFullYear() - annee < 18) {
        return { ok: false, message: "WeFilmGood est réservé aux adultes pour l'instant." };
      }
      maj = { annee_naissance: annee };
      break;
    }
    case "first_name":
    case "last_name": {
      // Un CinéFan (07/12, Sarah : « mettre le nom c'est bien, même s'il ne
      // s'affiche pas ») : son nom est gardé, facultatif, mais le nom affiché
      // (full_name) reste son prénom seul.
      if (profil?.category === "cinephile") {
        if (champ === "last_name") {
          maj = { last_name: v || null };
          break;
        }
        if (!v) return { ok: false, message: "Le prénom est obligatoire." };
        maj = { first_name: v, full_name: v, display_name: null };
        break;
      }
      if (!v) return { ok: false, message: "Le prénom et le nom sont obligatoires." };
      const prenom = champ === "first_name" ? v : (profil?.first_name ?? "").trim();
      const nom = champ === "last_name" ? v : (profil?.last_name ?? "").trim();
      // Pas de pseudonyme sur WFG 2 (migration 0065) : le nom affiché est
      // toujours prénom et nom.
      maj = { [champ]: v, full_name: [prenom, nom].filter(Boolean).join(" "), display_name: null };
      break;
    }
    case "biofilmo":
      if (!v) return { ok: false, message: "La biofilmographie est obligatoire." };
      maj = { biofilmo: v };
      break;
    case "societe":
      // La société : seul le producteur la saisit (14/11).
      if (profil?.category !== "producteur") return { ok: false };
      maj = { societe: v.slice(0, 200) || null };
      break;
    case "city":
      if (!v) return { ok: false, message: "La ville est obligatoire." };
      maj = { city: v };
      break;
    case "country":
      if (!v || !PAYS.some((p) => p.code === v)) return { ok: false, message: "Le pays est obligatoire." };
      maj = { country: v };
      break;
    case "agent_name":
      maj = { agent_name: v || null };
      break;
    case "site": {
      // Le site d'un auteur va sur son profil. Celui d'un producteur ou d'un
      // autre talent se range avec ses réseaux (08/12, Sarah : la référence
      // de « Je suis… » est un lien lié à la personne, « le site c'est dans
      // la partie suivante »).
      if (profil?.category === "auteur") {
        maj = { website: avecHttps(v || null) };
        break;
      }
      // Le CinéFan dont le cinéma est le métier (01/01/2027, Sarah : « Il n'y a
      // pas la case bio, ni la case métier », « Ajoute les cases pro ») : sa
      // référence va sur son profil, là où l'administration la lit pour le valider.
      if (profil?.category === "cinephile") {
        maj = { website: avecHttps(v || null) };
        break;
      }
      if (profil?.category !== "producteur" && profil?.category !== "talent") return { ok: false };
      const url = avecHttps(v || null);
      const { error } = url
        ? await supabase.from("profile_social_links").upsert({ profile_id: user.id, network: "site", url })
        : await supabase.from("profile_social_links").delete().eq("profile_id", user.id).eq("network", "site");
      return error ? { ok: false, message: "Non enregistré. Réessaie." } : fini();
    }
    case "phone": {
      // Le téléphone est réservé à l'administration : il vit dans la table
      // privée, jamais sur le profil visible des membres.
      const { error } = await supabase
        .from("profile_private_details")
        .upsert({ profile_id: user.id, phone: v || null, updated_at: maintenant });
      return error ? { ok: false, message: "Non enregistré. Réessaie." } : fini();
    }
    case "linkedin": {
      // « linkedin.com/in/… » vaut « https://linkedin.com/in/… » : on complète.
      const url = avecHttps(v || null);
      const { error } = url
        ? await supabase.from("profile_social_links").upsert({ profile_id: user.id, network: "linkedin", url })
        : await supabase.from("profile_social_links").delete().eq("profile_id", user.id).eq("network", "linkedin");
      return error ? { ok: false, message: "Non enregistré. Réessaie." } : fini();
    }
    case "imdb": {
      // La page IMDb d'un auteur, facultative (08/12, Sarah). Celle d'un
      // producteur ou d'un autre talent est sa référence de « Je suis… ».
      if (profil?.category !== "auteur") return { ok: false };
      const url = avecHttps(v || null);
      const { error } = url
        ? await supabase.from("profile_social_links").upsert({ profile_id: user.id, network: "imdb", url })
        : await supabase.from("profile_social_links").delete().eq("profile_id", user.id).eq("network", "imdb");
      return error ? { ok: false, message: "Non enregistré. Réessaie." } : fini();
    }
    default:
      return { ok: false };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ ...maj, updated_at: maintenant })
    .eq("id", user.id);
  if (error) {
    console.error("Profil en ligne refusé :", error.message);
    return { ok: false, message: "Non enregistré. Réessaie." };
  }
  return fini();
}

/**
 * Les questions oui/non de « Ton parcours ». « Non » efface ce qui allait
 * avec : le nom de l'agent, le site de l'auteur, le lien LinkedIn et le site
 * du producteur ou de l'autre talent.
 */
export async function enregistrerOuiNon(
  question: "agent_reponse" | "site_reponse" | "reseaux_reponse",
  oui: boolean,
  /** « Non » posé par le site, pas par le membre : ne vaut que sans réponse, et n'efface aucun lien (14/12). */
  parDefaut = false,
): Promise<Retour> {
  const { supabase, user } = await membre();
  if (!user) return { ok: false, message: "Connexion requise." };

  if (parDefaut) {
    // Un lien posé entre-temps par l'administration vaut une réponse.
    const { data: profil } = await supabase.from("profiles").select("website").eq("id", user.id).maybeSingle();
    const { count } = await supabase
      .from("profile_social_links")
      .select("network", { count: "exact", head: true })
      .eq("profile_id", user.id);
    if (question === "site_reponse" ? profil?.website : count) return { ok: true };
    const { error } = await supabase.from("profiles").update({ [question]: false }).eq("id", user.id).is(question, null);
    return error ? { ok: false } : fini();
  }

  let maj: Record<string, unknown> = { [question]: oui };
  if (question === "agent_reponse" && !oui) maj = { ...maj, agent_name: null };
  if (question === "site_reponse") {
    const { data: profil } = await supabase.from("profiles").select("category").eq("id", user.id).maybeSingle();
    if (profil?.category !== "auteur") return { ok: false };
    if (!oui) maj = { ...maj, website: null };
  }
  if (question === "reseaux_reponse" && !oui) {
    await supabase.from("profile_social_links").delete().eq("profile_id", user.id).in("network", ["linkedin", "site", "imdb"]);
  }

  const { error } = await supabase
    .from("profiles")
    .update({ ...maj, updated_at: new Date().toISOString() })
    .eq("id", user.id);
  return error ? { ok: false, message: "Non enregistré. Réessaie." } : fini();
}

/**
 * La tranche d'âge du CinéFan (18/12/2026, Sarah) : un seul choix parmi cinq,
 * à la place des deux oui/non « étudiant » / « à la retraite ». Vide = effacée.
 */
export async function enregistrerTrancheAge(valeur: string): Promise<Retour> {
  const { supabase, user } = await membre();
  if (!user) return { ok: false, message: "Connexion requise." };
  const v = String(valeur ?? "").trim();
  if (v && !TRANCHES_AGE.some((t) => t.value === v)) return { ok: false };
  const { data: profil } = await supabase.from("profiles").select("category").eq("id", user.id).maybeSingle();
  if (profil?.category !== "cinephile") return { ok: false };
  const { error } = await supabase
    .from("profiles")
    .update({ tranche_age: v || null, updated_at: new Date().toISOString() })
    .eq("id", user.id);
  return error ? { ok: false, message: "Non enregistré. Réessaie." } : fini();
}

/**
 * « Je suis… ». Un auteur est actif tout de suite ; un producteur ou un
 * autre talent doit donner sa référence professionnelle, et passe en
 * validation par l'équipe (Sarah, 06/12 : « c'est le cœur de la
 * plateforme ») — la fonction choisir_categorie pose le statut.
 */
export async function enregistrerCategorie(category: string, reference: string, metier = ""): Promise<Retour> {
  const { supabase, user } = await membre();
  if (!user) return { ok: false, message: "Connexion requise." };
  if (!CATEGORIES.includes(category)) return { ok: false, message: "Choisis qui tu es." };

  const doitProuver = category === "producteur" || category === "talent";
  // Le premier métier d'un talent, le seul que l'équipe vérifie (22/12).
  // Pour un auteur, c'est son domaine d'écriture, sans vérification (23/12).
  const premier = category === "talent" || category === "auteur" ? String(metier ?? "").trim() : "";
  if (premier && !(category === "auteur" ? METIERS_D_AUTEUR : METIERS_PREMIERS).includes(premier)) return { ok: false };
  const website = avecHttps(String(reference ?? "").trim() || null);
  if (doitProuver && !website) {
    return {
      ok: false,
      message: "La référence professionnelle est obligatoire pour un producteur ou un autre talent.",
    };
  }

  const { data: avant } = await supabase.from("profiles").select("category, website").eq("id", user.id).maybeSingle();
  // L'auteur qui devient producteur ou autre talent garde son site : la
  // référence va prendre sa place, il se range avec ses réseaux (14/12).
  if (doitProuver && avant?.category === "auteur" && avant.website && avant.website !== website) {
    const { error: refus } = await supabase
      .from("profile_social_links")
      .upsert({ profile_id: user.id, network: "site", url: avant.website }, { onConflict: "profile_id,network", ignoreDuplicates: true });
    if (refus) return { ok: false, message: "Non enregistré. Réessaie." };
  }

  const { error } = await supabase.rpc("choisir_categorie", { p_category: category });
  if (error) {
    console.error("Catégorie refusée :", error.message);
    return { ok: false, message: "Non enregistré. Réessaie." };
  }
  if (doitProuver) {
    const { error: refus } = await supabase
      .from("profiles")
      .update({ website, updated_at: new Date().toISOString() })
      .eq("id", user.id);
    if (refus) return { ok: false, message: "Non enregistré. Réessaie." };
  }
  // Un talent déjà rangé qui ne touche qu'à sa référence garde son premier métier.
  if (category !== "talent" || premier) {
    const { error: refus } = await supabase
      .from("profiles")
      .update({ metier_principal: premier || null })
      .eq("id", user.id);
    if (refus) return { ok: false, message: "Non enregistré. Réessaie." };
  }
  // Le premier métier compte aussi parmi les métiers du membre.
  if (premier) {
    const retour = await basculerMetier(premier, true);
    if (!retour.ok) return retour;
  }
  return fini();
}

/**
 * Les domaines d'écriture d'un auteur : aucun, un ou plusieurs (23/12/2026,
 * Sarah : « Laisser la possibilité de cocher plusieurs cases », après l'essai
 * du matin à un seul choix). Ils comptent parmi ses métiers ; ceux qui ne
 * sont plus allumés sont décochés. Le premier de la liste reste rangé dans
 * metier_principal.
 */
export async function enregistrerDomainesEcriture(slugs: string[]): Promise<Retour> {
  const { supabase, user } = await membre();
  if (!user) return { ok: false, message: "Connexion requise." };
  const voulus = METIERS_D_AUTEUR.filter((m) => Array.isArray(slugs) && slugs.includes(m));
  if (Array.isArray(slugs) && slugs.some((m) => !METIERS_D_AUTEUR.includes(m))) return { ok: false };
  const { data: profil } = await supabase.from("profiles").select("category").eq("id", user.id).maybeSingle();
  if (profil?.category !== "auteur") return { ok: false };
  const { data: repris } = await supabase.rpc("metiers_du_membre", { uid: user.id });
  const actuels = ((repris as string[] | null) ?? []).filter((m) => METIERS_D_AUTEUR.includes(m));
  for (const m of voulus.filter((v) => !actuels.includes(v))) {
    const retour = await basculerMetier(m, true);
    if (!retour.ok) return retour;
  }
  for (const m of actuels.filter((v) => !voulus.includes(v))) {
    const retour = await basculerMetier(m, false);
    if (!retour.ok) return retour;
  }
  const { error } = await supabase.from("profiles").update({ metier_principal: voulus[0] ?? null }).eq("id", user.id);
  return error ? { ok: false, message: "Non enregistré. Réessaie." } : fini();
}

/** Un métier coché ou décoché (la liste unique des quinze, 06/12). */
export async function basculerMetier(slug: string, coche: boolean): Promise<Retour> {
  const { supabase, user } = await membre();
  if (!user) return { ok: false, message: "Connexion requise." };
  if (!METIERS_TOUS.includes(slug)) return { ok: false };
  // Un membre repris de WFG 1 sans métier enregistré ici voit ceux de WFG 1
  // cochés (metiers_du_membre, 11/10) : au premier ovale touché, on les
  // enregistre d'abord, sinon ils disparaîtraient tous d'un coup.
  const { count: deja } = await supabase
    .from("profile_roles")
    .select("role_slug", { count: "exact", head: true })
    .eq("profile_id", user.id)
    .neq("role_slug", "lecteur");
  if (!deja) {
    const { data: repris } = await supabase.rpc("metiers_du_membre", { uid: user.id });
    const aGarder = ((repris as string[] | null) ?? []).filter((m) => METIERS_TOUS.includes(m) && m !== slug);
    if (aGarder.length) {
      await supabase
        .from("profile_roles")
        .upsert(
          aGarder.map((role_slug) => ({ profile_id: user.id, role_slug })),
          { onConflict: "profile_id,role_slug", ignoreDuplicates: true },
        );
    }
  }

  const { error } = coche
    ? await supabase
        .from("profile_roles")
        .upsert({ profile_id: user.id, role_slug: slug }, { onConflict: "profile_id,role_slug", ignoreDuplicates: true })
    : await supabase.from("profile_roles").delete().eq("profile_id", user.id).eq("role_slug", slug);
  if (error) {
    console.error("Métier refusé :", error.message);
    return { ok: false, message: "Non enregistré. Réessaie." };
  }
  return fini();
}

/** Une langue cochée ou décochée ; il en faut toujours au moins une. */
export async function basculerLangue(code: string, coche: boolean): Promise<Retour> {
  const { supabase, user } = await membre();
  if (!user) return { ok: false, message: "Connexion requise." };

  const { data: langue } = await supabase.from("languages").select("code").eq("code", code).maybeSingle();
  if (!langue) return { ok: false };

  if (coche) {
    const { error } = await supabase
      .from("profile_languages")
      .upsert({ profile_id: user.id, language_code: code }, { onConflict: "profile_id,language_code", ignoreDuplicates: true });
    return error ? { ok: false, message: "Non enregistré. Réessaie." } : fini();
  }

  const { data: les } = await supabase.from("profile_languages").select("language_code").eq("profile_id", user.id);
  const restantes = (les ?? []).filter((l) => l.language_code !== code);
  if (restantes.length === 0) return { ok: false, message: "Indique au moins une langue parlée." };
  const { error } = await supabase
    .from("profile_languages")
    .delete()
    .eq("profile_id", user.id)
    .eq("language_code", code);
  return error ? { ok: false, message: "Non enregistré. Réessaie." } : fini();
}

/** Des réponses du tambour CinéVibe, enregistrées en passant à la suivante. */
export async function enregistrerReponsesCineMatch(reponses: ReponseTambour[]): Promise<Retour> {
  const { supabase, user } = await membre();
  if (!user) return { ok: false, message: "Connexion requise." };
  const refus = await enregistrerReponses(supabase, user.id, (reponses ?? []).slice(0, 30));
  return refus ? { ok: false, message: refus } : { ok: true };
}

/** La ligne CinéVibe refermée : ce qui reste part, puis le verrou se pose. */
export async function quitterCineMatch(reponses: ReponseTambour[]): Promise<Retour> {
  const { supabase, user } = await membre();
  if (!user) return { ok: false };
  const refus = await enregistrerReponses(supabase, user.id, (reponses ?? []).slice(0, 30));
  await verrouillerSiAssez(supabase, user.id);
  return refus ? { ok: false, message: refus } : { ok: true };
}
