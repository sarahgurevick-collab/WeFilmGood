import type { SupabaseClient } from "@supabase/supabase-js";
import { PRIX_LECTURE_ADHERENT_CENTIMES, PRIX_LECTURE_CENTIMES } from "@/lib/lecture-paiement";

/**
 * La phrase qui rappelle à un auteur qu'il est adhérent, et que la lecture
 * lui coûte donc moins cher (27/11, Sarah : beaucoup d'adhésions ont été
 * offertes pour démarrer, et rien ne le disait à l'auteur). Affichée sur
 * l'écran d'envoi du scénario et en haut de la page Adhésion.
 *
 * « annuel·le » quand l'adhésion court sur un an (quelle que soit sa formule) ;
 * rien quand la personne n'a pas d'adhésion en cours, ou qu'on n'a pas le
 * droit de la lire (seuls le titulaire et l'administration la voient).
 */
/** L'adhésion en cours : annuelle ou non, sa fin écrite en toutes lettres, les jours qui restent. null sans adhésion en cours. */
export async function adhesionEnCours(
  supabase: SupabaseClient,
  profileId: string,
): Promise<{ annuelle: boolean; fin: string | null; joursRestants: number | null } | null> {
  const { data } = await supabase
    .from("memberships")
    .select("started_at, expires_at")
    .eq("profile_id", profileId)
    .eq("status", "active")
    .order("expires_at", { ascending: false, nullsFirst: true })
    .limit(1)
    .maybeSingle<{ started_at: string | null; expires_at: string | null }>();
  if (!data) return null;

  const fin = data.expires_at ? new Date(data.expires_at) : null;
  if (fin && fin.getTime() <= Date.now()) return null;

  const debut = data.started_at ? new Date(data.started_at) : null;
  const jours = fin && debut ? (fin.getTime() - debut.getTime()) / 86_400_000 : 0;
  return {
    annuelle: jours >= 300,
    fin: fin
      ? fin.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" })
      : null,
    joursRestants: fin ? Math.ceil((fin.getTime() - Date.now()) / 86_400_000) : null,
  };
}

/**
 * « Ton adhésion annuelle te transporte jusqu'au … » (11/12/2026, Sarah, à la place de
 * « Tu es adhérent·e annuel·le jusqu'au … »). Sans point final : la phrase peut se poursuivre.
 * Une adhésion sans date de fin garde l'ancienne tournure.
 */
export function phraseAdhesion(a: { annuelle: boolean; fin: string | null }): string {
  return a.fin
    ? `Ton adhésion${a.annuelle ? " annuelle" : ""} te transporte jusqu’au ${a.fin}`
    : `Tu es adhérent·e${a.annuelle ? " annuel·le" : ""}`;
}

// Les 7 € d’avoir ajoutés (20/12, Sarah : « Il faut ajouter les 7€ de crédit »),
// mêmes mots que la carte à 50 € de l’orbite.
export async function phraseAdherent(supabase: SupabaseClient, profileId: string): Promise<string | null> {
  const a = await adhesionEnCours(supabase, profileId);
  if (!a) return null;
  const prix = (centimes: number) => `${centimes / 100} €`;
  return `${phraseAdhesion(a)} : la lecture de ton scénario est à ${prix(
    PRIX_LECTURE_ADHERENT_CENTIMES
  )} au lieu de ${prix(PRIX_LECTURE_CENTIMES)}, + 7 € d’avoir à utiliser sur ton prochain dépôt ou à convertir en soleils.`;
}
