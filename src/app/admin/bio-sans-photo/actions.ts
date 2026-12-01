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
  if (!admin || !id) return { erreur: "La photo n'a pas pu être enregistrée. Réessayez dans un instant." };

  const { data: profil } = await admin.from("profiles").select("avatar_url").eq("id", id).maybeSingle();
  if (!profil) return { erreur: "Ce profil n'existe plus." };
  if (profil.avatar_url) return { erreur: "Ce profil a déjà une photo : rechargez la page." };

  const r = await poserPhotoAuteur(formData);
  // Le dossier des photos est fermé : on rend l'adresse signée, la seule qui s'affiche.
  return "url" in r ? { url: photoNette(r.url) ?? r.url } : r;
}
