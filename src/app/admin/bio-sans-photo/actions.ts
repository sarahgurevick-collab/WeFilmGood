"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { photoNette } from "@/lib/photo";
import { poserPhotoAuteur } from "../auteurs-selectionnes/actions";
import { lireAdresse, liensDuTalent, nomDuLien, type Lien } from "./liens";

/**
 * La photo de profil posée depuis l'onglet « Bio sans photo » (01/12/2026,
 * Sarah : « si tu as trouvé les bios, il doit être possible de trouver une
 * photo »). Même traitement que la photo des auteurs sélectionnés (carré de
 * 600 pixels centré sur le visage). Un profil qui a reçu une photo entre
 * temps — le membre s'est connecté — n'est jamais écrasé.
 */
export async function poserPhotoProfil(formData: FormData): Promise<{ url: string } | { erreur: string }> {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return { erreur: "Réservé à l'administration." };
  const admin = createAdminClient();
  const id = String(formData.get("profile_id") ?? "");
  if (!admin || !id) return { erreur: "La photo n'a pas pu être enregistrée. Réessaie dans un instant." };

  const { data: profil } = await admin.from("profiles").select("avatar_url").eq("id", id).maybeSingle();
  if (!profil) return { erreur: "Ce profil n'existe plus." };
  if (profil.avatar_url) return { erreur: "Ce profil a déjà une photo : recharge la page." };

  const r = await poserPhotoAuteur(formData);
  // Le dossier des photos est fermé : on rend l'adresse signée, la seule qui s'affiche.
  return "url" in r ? { url: photoNette(r.url) ?? r.url } : r;
}

/**
 * « Rien trouvé » (10/12/2026, Sarah : « Peux-tu les enlever de la page ?
 * Sinon je ne vais pas me souvenir que c'est déjà cherché ») : le talent
 * sort de la liste. Rien ne change sur son profil.
 */
export async function noterRienTrouve(profileId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return "Réservé à l'administration.";
  const admin = createAdminClient();
  if (!admin || !profileId) return "Non enregistré. Réessaie.";
  const { error } = await admin
    .from("photos_cherchees_sans_resultat")
    .upsert({ profile_id: profileId }, { onConflict: "profile_id" });
  if (error) {
    console.error("Photo cherchée sans résultat non notée :", error.message);
    return "Non enregistré. Réessaie.";
  }
  return null;
}

type Liens = { liens: Lien[] } | { erreur: string };
const RATE = { erreur: "Non enregistré. Réessaie." };

/** Le talent et ses liens, pour l'administration seule. */
async function lireTalent(profileId: string) {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return { erreur: "Réservé à l'administration." };
  const admin = createAdminClient();
  if (!admin || !profileId) return RATE;
  const [{ data: profil }, { data: reseaux, error }] = await Promise.all([
    admin.from("profiles").select("category, website").eq("id", profileId).maybeSingle(),
    admin.from("profile_social_links").select("network, url").eq("profile_id", profileId),
  ]);
  if (!profil) return { erreur: "Ce profil n'existe plus." };
  if (error) return RATE;
  const category = profil.category as string | null;
  return {
    admin,
    auteur: category === "auteur",
    website: ((profil.website as string | null) ?? "").trim(),
    // Le second lien, rangé avec les réseaux (voir liens.ts).
    reseau: category === "auteur" ? "imdb" : "site",
    autre: ((reseaux ?? []).find((r) => r.network === (category === "auteur" ? "imdb" : "site"))?.url ?? "").trim(),
    liens: (website: string, autre: string) =>
      liensDuTalent(category, website, autre ? [{ network: category === "auteur" ? "imdb" : "site", url: autre }] : []),
  };
}

type Talent = Exclude<Awaited<ReturnType<typeof lireTalent>>, { erreur: string }>;

/** Écrit ce qui a changé : d'abord le second lien, pour ne jamais en perdre un. */
async function ranger(t: Talent, profileId: string, website: string, autre: string): Promise<Liens> {
  if (autre !== t.autre) {
    const { error } = autre
      ? await t.admin.from("profile_social_links").upsert({ profile_id: profileId, network: t.reseau, url: autre })
      : await t.admin.from("profile_social_links").delete().eq("profile_id", profileId).eq("network", t.reseau);
    if (error) {
      console.error("Lien d'un talent non enregistré :", error.message);
      return RATE;
    }
  }
  // Un « Non » du talent à « As-tu un site ? » ou « …des réseaux ? » cacherait le lien dans son profil.
  const maj: Record<string, unknown> = {};
  if (website !== t.website) {
    maj.website = website || null;
    if (t.auteur && website) maj.site_reponse = true;
  }
  if (autre && autre !== t.autre) maj.reseaux_reponse = true;
  if (Object.keys(maj).length) {
    const { error } = await t.admin.from("profiles").update(maj).eq("id", profileId);
    if (error) {
      console.error("Lien d'un talent non enregistré :", error.message);
      return RATE;
    }
  }
  return { liens: t.liens(website, autre) };
}

/**
 * Un lien posé depuis « Bio sans photo » (14/12/2026, Sarah) : page IMDb,
 * page Unifrance ou site. Un lien déjà donné n'est jamais remplacé, sauf une
 * page IMDb par une autre page IMDb : il faut d'abord le retirer.
 */
export async function enregistrerLien(profileId: string, saisie: string): Promise<Liens> {
  const t = await lireTalent(profileId);
  if ("erreur" in t) return { erreur: t.erreur };
  const lu = lireAdresse(String(saisie ?? ""));
  if ("erreur" in lu) return lu;
  const { url } = lu;
  const nom = nomDuLien(url);
  if (t.website === url || t.autre === url) return { liens: t.liens(t.website, t.autre) };
  const occupe = (lien: string): Liens => ({ erreur: `Ce talent a déjà un lien : ${lien}. Retire-le d'abord.` });

  if (t.auteur) {
    if (nom === "IMDb") return ranger(t, profileId, t.website, url);
    return t.website ? occupe(t.website) : ranger(t, profileId, url, t.autre);
  }
  // Producteur ou autre talent : la référence d'abord.
  if (!t.website) return ranger(t, profileId, url, t.autre);
  if (nom === "Son site") return t.autre || nomDuLien(t.website) === nom ? occupe(t.autre || t.website) : ranger(t, profileId, t.website, url);
  if (nomDuLien(t.website) === nom && nom === "IMDb") return ranger(t, profileId, url, t.autre);
  // Son site tenait lieu de référence : il passe à la seconde place, la page IMDb prend la première.
  if (nomDuLien(t.website) === "Son site" && !t.autre) return ranger(t, profileId, url, t.website);
  return occupe(t.website);
}

/** Retire un lien de la fiche du talent. */
export async function retirerLien(profileId: string, url: string): Promise<Liens> {
  const t = await lireTalent(profileId);
  if ("erreur" in t) return { erreur: t.erreur };
  return ranger(t, profileId, t.website === url ? "" : t.website, t.autre === url ? "" : t.autre);
}
