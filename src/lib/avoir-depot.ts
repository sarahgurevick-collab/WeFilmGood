import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * L'avoir du dépôt (Sarah, 08-09/12/2026 ; migration 0388) : chaque dépôt
 * payé par un adhérent lui donne 7 € d'avoir, à prendre en 7 € de moins sur
 * son prochain dépôt ou en soleils, un à la fois (3,50 € le soleil ; ce qui
 * reste de l'avoir se déduit du dépôt suivant — 0400). Réservé aux adhérents, valable
 * jusqu'à la fin de l'adhésion en cours.
 *
 * L'avoir est donné dans la base, au paiement (déclencheur
 * avoir_depot_au_paiement). Ici : le lire, et savoir s'il se montre.
 *
 * TEXTES EN ATTENTE DE VALIDATION PAR SARAH : tant que AVOIR_DEPOT ne vaut
 * pas « oui » dans .env.local, seule l'administration voit l'avoir et peut
 * s'en servir. Les avoirs, eux, sont déjà donnés à chaque dépôt payé.
 */
export const AVOIR_DEPOT_CENTIMES = 700;
/** Ce que vaut un soleil pris sur l'avoir (le soleil adhérent du Pack de 5). */
export const SOLEIL_AVOIR_CENTIMES = 350;

export function avoirOuvert(estAdmin: boolean): boolean {
  return process.env.AVOIR_DEPOT === "oui" || estAdmin;
}

/** amount_cents : ce qui RESTE de l'avoir, soleils déjà pris retirés. */
export type AvoirDepot = { id: string; amount_cents: number; expire_le: string | null };

/**
 * Le plus ancien avoir encore valable d'un adhérent (à n'appeler que pour
 * un porteur dont l'adhésion est active). Le client fixe qui peut lire :
 * le porteur lui-même, l'administration, ou le serveur.
 */
export async function avoirDisponible(client: SupabaseClient, profileId: string): Promise<AvoirDepot | null> {
  const { data } = await client
    .from("avoirs_depot")
    .select("id, amount_cents, expire_le, soleils")
    .eq("profile_id", profileId)
    .is("utilise_le", null)
    .or(`expire_le.is.null,expire_le.gt.${new Date().toISOString()}`)
    .order("cree_le", { ascending: true })
    .limit(1)
    .maybeSingle<AvoirDepot & { soleils: number | null }>();
  if (!data) return null;
  const reste = data.amount_cents - (data.soleils ?? 0) * SOLEIL_AVOIR_CENTIMES;
  return reste > 0 ? { id: data.id, amount_cents: reste, expire_le: data.expire_le } : null;
}
