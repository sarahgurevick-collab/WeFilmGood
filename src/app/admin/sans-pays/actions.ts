"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { PAYS } from "@/lib/pays";

/**
 * Sarah pose la ville et le pays où habite un talent (09/12/2026), depuis
 * l'onglet « Profils sans pays ». Le pays est le code à deux lettres de la
 * liste du site. La page n'est pas rechargée : la ligne reste en place,
 * marquée comme enregistrée, pour qu'elle ne saute pas sous ses yeux.
 */
export async function poserVillePays(
  profileId: string,
  ville: string,
  pays: string,
): Promise<{ ok: true } | { erreur: string }> {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return { erreur: "Réservé à l'administration." };
  const admin = createAdminClient();
  const code = pays.trim().toUpperCase();
  if (!admin || !profileId || !PAYS.some((p) => p.code === code)) {
    return { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  }
  const { error } = await admin
    .from("profiles")
    .update({ country: code, ...(ville.trim() ? { city: ville.trim() } : {}) })
    .eq("id", profileId);
  if (error) {
    console.error("Profils sans pays : échec", error.message);
    return { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  }
  return { ok: true };
}

/**
 * La biographie d'un talent, posée depuis l'onglet « Profils sans pays »
 * (22/12/2026, Sarah : « une colonne Bio que je remplis si elle manque »).
 * N'écrit que si la bio est vide : une bio déjà écrite n'est jamais écrasée.
 * Elle va dans « biofilmo », le champ que le talent remplit sur son profil et
 * que sa page publique affiche (01/01/2027, Sarah : « corrige la colonne Bio
 * de la page sans pays ») ; l'ancien champ « bio » n'était montré nulle part.
 */
export async function poserBio(
  profileId: string,
  bio: string,
): Promise<{ ok: true } | { erreur: string }> {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return { erreur: "Réservé à l'administration." };
  const texte = bio.trim();
  const admin = createAdminClient();
  if (!admin || !profileId || !texte) {
    return { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  }
  const { data, error } = await admin
    .from("profiles")
    .update({ biofilmo: texte })
    .eq("id", profileId)
    .or("biofilmo.is.null,biofilmo.eq.")
    .select("id");
  if (error) {
    console.error("Profils sans pays : bio non posée", error.message);
    return { erreur: "L'enregistrement a échoué. Réessaie dans un instant." };
  }
  if (!data || data.length === 0) {
    return { erreur: "Cette bio est déjà remplie : elle n'a pas été modifiée." };
  }
  return { ok: true };
}
