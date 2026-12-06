import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { TEXTES } from "@/app/cinematch/textes";
import { MIN_REPONSES, reponsesVerrouillees } from "@/lib/cinematch-constantes";

/**
 * Le CinéMatch de « Mon profil » en tambour (06/12/2026) : chaque réponse
 * s'enregistre quand on passe à la question suivante, et le verrou se pose
 * quand on referme la ligne ou qu'on quitte la page (Sarah : « Oui, à la
 * fermeture »). Mêmes règles que le formulaire (saveGouts) : une réponse
 * libre l'emporte sur la liste et s'enregistre « autre:… » en minuscules.
 */

export type ReponseTambour = { cle: string; liste: string; libre: string };

const PLAFOND_LIBRE = 200;

/** « autre:… », la valeur de la liste, ou rien. */
function valeurDe({ liste, libre }: ReponseTambour): string | null {
  const l = (libre ?? "").trim();
  const v = (liste ?? "").trim();
  if (l) return "autre:" + l.toLowerCase().slice(0, PLAFOND_LIBRE);
  if (v) return v.slice(0, 100);
  return null;
}

/**
 * Enregistre des réponses du tambour. Une réponse déjà donnée ne change
 * plus si le CinéMatch est verrouillé ; une question restée vide peut
 * toujours recevoir sa réponse. Renvoie le message d'un refus, ou rien.
 */
export async function enregistrerReponses(
  supabase: SupabaseClient,
  userId: string,
  reponses: ReponseTambour[],
): Promise<string | null> {
  if (!reponses.length) return null;
  const [{ data: questions }, { data: fiche, error: erreurFiche }] = await Promise.all([
    supabase.from("personality_questions").select("key"),
    supabase
      .from("profiles")
      .select("personality_answers, personality_locked_at, personality_unlocked_at")
      .eq("id", userId)
      .maybeSingle(),
  ]);
  // Une lecture ratée ne doit jamais faire croire qu'il n'y a aucune
  // réponse : on écrirait par-dessus celles déjà données.
  if (erreurFiche || !fiche) {
    if (erreurFiche) console.error("Réponses CinéMatch illisibles :", erreurFiche.message);
    return "Non enregistré. Réessaie.";
  }
  const cles = new Set((questions ?? []).map((q) => q.key as string));
  const anciennes = ((fiche?.personality_answers ?? {}) as Record<string, string>) ?? {};
  const verrou = reponsesVerrouillees(fiche);
  const nouvelles = { ...anciennes };
  let refus: string | null = null;
  let change = false;

  for (const r of reponses) {
    if (!cles.has(r.cle)) continue;
    const valeur = valeurDe(r);
    const avant = anciennes[r.cle];
    if ((valeur ?? undefined) === avant) continue;
    if (verrou && avant) {
      refus = TEXTES.reponsesVerrouillees;
      continue;
    }
    if (valeur) nouvelles[r.cle] = valeur;
    else delete nouvelles[r.cle];
    change = true;
  }

  if (change) {
    const { error } = await supabase
      .from("profiles")
      .update({ personality_answers: nouvelles, updated_at: new Date().toISOString() })
      .eq("id", userId);
    if (error) {
      console.error("Réponse CinéMatch refusée :", error.message);
      return "Non enregistré. Réessaie.";
    }
  }
  return refus;
}

/**
 * Pose le verrou si le membre a au moins 12 réponses (la ligne refermée, la
 * page quittée). Un déverrouillage de l'administration ne vaut que pour
 * cette visite : il est effacé ici.
 */
export async function verrouillerSiAssez(supabase: SupabaseClient, userId: string) {
  const { data: fiche, error } = await supabase
    .from("profiles")
    .select("personality_answers, personality_locked_at, personality_unlocked_at")
    .eq("id", userId)
    .maybeSingle();
  if (error || !fiche) return;
  const nombre = Object.keys((fiche?.personality_answers ?? {}) as object).length;
  if (nombre < MIN_REPONSES) return;
  if (fiche?.personality_locked_at && !fiche?.personality_unlocked_at) return;
  await supabase
    .from("profiles")
    .update({ personality_locked_at: new Date().toISOString(), personality_unlocked_at: null })
    .eq("id", userId);
}
