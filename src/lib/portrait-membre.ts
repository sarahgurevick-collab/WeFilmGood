import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { avatarsDe } from "@/app/mes-messages/avatars";

/**
 * Le portrait d'un membre connecté, comme sur le bouton de la barre noire
 * (BarreNav) : sa photo, sinon la lettre de son métier, sinon l'initiale de
 * son prénom. Sert aussi à la bande blanche de l'accueil (07/12, Sarah :
 * « Oui, mets ma photo »).
 */
export async function portraitDuMembre(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ photo: string | null; lettre: string }> {
  const [avatars, { data: moi }] = await Promise.all([
    avatarsDe(supabase, [userId]),
    supabase
      .from("profiles")
      .select("first_name, full_name")
      .eq("id", userId)
      .maybeSingle<{ first_name: string | null; full_name: string | null }>(),
  ]);
  const avatar = avatars.get(userId);
  const prenom = moi?.first_name?.trim() || moi?.full_name?.trim().split(/\s+/)[0] || "";
  const lettre = avatar?.lettre && avatar.lettre !== "?" ? avatar.lettre : prenom.charAt(0).toUpperCase() || "?";
  return { photo: avatar?.src ?? null, lettre };
}
