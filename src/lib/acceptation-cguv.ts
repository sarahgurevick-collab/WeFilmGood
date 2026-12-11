import type { SupabaseClient } from "@supabase/supabase-js";

/** La case des CGUV a-t-elle été cochée dans ce formulaire ? */
export function cguvCochees(formData: FormData): boolean {
  return formData.get("cguv") === "oui";
}

/**
 * Garde la trace de l'acceptation (0407) avec la version des CGUV en ligne.
 * Une trace qui échoue n'empêche pas le paiement.
 */
export async function noterAcceptationCguv(
  admin: SupabaseClient,
  profileId: string,
  quoi: "adhesion" | "soleils" | "adhesion_soleils" | "lecture",
  reference: string | null,
) {
  try {
    const { data: doc } = await admin.from("legal_documents").select("updated_at").eq("slug", "cguv").maybeSingle();
    const { error } = await admin.from("acceptations_cguv").insert({
      profile_id: profileId,
      quoi,
      reference,
      version_cguv: doc?.updated_at ?? null,
    });
    if (error) console.error("Acceptation des CGUV non notée", error);
  } catch (e) {
    console.error("Acceptation des CGUV non notée", e);
  }
}
