"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { photoNette } from "@/lib/photo";
import { poserPhotoAuteur } from "../auteurs-selectionnes/actions";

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

/**
 * La page IMDb posée depuis « Bio sans photo » (14/12/2026, Sarah). Elle va
 * là où le talent l'aurait mise lui-même : « Ton parcours » pour un auteur,
 * la référence de « Je suis… » pour un producteur ou un autre talent. Une
 * autre référence déjà donnée n'est jamais remplacée.
 */
export async function enregistrerPageImdb(
  profileId: string,
  saisie: string,
): Promise<{ url: string } | { erreur: string }> {
  const rate = { erreur: "Non enregistré. Réessaie." };
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return { erreur: "Réservé à l'administration." };
  const admin = createAdminClient();
  if (!admin || !profileId) return rate;

  const brut = String(saisie ?? "").trim();
  const code = /imdb\.com\/.*?\b(nm\d{5,})/i.exec(brut)?.[1]?.toLowerCase();
  if (brut && !code) return { erreur: "Colle l'adresse de sa page IMDb (imdb.com/name/nm…)." };
  const url = code ? `https://www.imdb.com/name/${code}/` : "";

  const { data: profil } = await admin.from("profiles").select("category, website").eq("id", profileId).maybeSingle();
  if (!profil) return { erreur: "Ce profil n'existe plus." };

  if (profil.category === "auteur") {
    const { error } = url
      ? await admin.from("profile_social_links").upsert({ profile_id: profileId, network: "imdb", url })
      : await admin.from("profile_social_links").delete().eq("profile_id", profileId).eq("network", "imdb");
    if (error) {
      console.error("Page IMDb d'un auteur non enregistrée :", error.message);
      return rate;
    }
    return { url };
  }

  const actuel = (profil.website as string | null)?.trim() ?? "";
  if (actuel && !/imdb\.com/i.test(actuel)) {
    return url ? { erreur: `Ce talent a déjà une référence : ${actuel}` } : { url: "" };
  }
  const { error } = await admin.from("profiles").update({ website: url || null }).eq("id", profileId);
  if (error) {
    console.error("Page IMDb non enregistrée :", error.message);
    return rate;
  }
  return { url };
}
