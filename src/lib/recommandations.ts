import "server-only";

import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Qui recommande qui (25/12/2026, Sarah ; migration 0505).
 *
 * Chaque membre a un lien personnel, /i/CODE. Le visiteur qui l'ouvre garde
 * le code trente jours dans son navigateur ; s'il s'inscrit pendant ce temps
 * (par email ou avec Google), son compte retient qui l'a invité. Une
 * personne recommandée par une personne sûre (administration ou talent de
 * WFG) voit ses avis du CinéCrush paraître sans passer par le filtre.
 */
/**
 * Le lien personnel sur « Mon profil » : montré à l'administration seulement
 * tant que Sarah n'a pas validé le titre du bloc (« Ton lien d'invitation »,
 * mots de Claude). Passer à `true` pour l'ouvrir à tous les membres.
 */
export const LIEN_INVITATION_POUR_TOUS = false;

export const COOKIE_INVITATION = "wfg_invite_par";
export const DUREE_INVITATION = 30 * 24 * 3600;

const FORME_DU_CODE = /^[a-z0-9]{6,16}$/;
// Sans 0/o, 1/l/i : un lien se dicte et se recopie parfois à la main.
const LETTRES = "abcdefghjkmnpqrstuvwxyz23456789";

export function codeValable(code: string | null | undefined): code is string {
  return !!code && FORME_DU_CODE.test(code);
}

/** Le membre à qui appartient ce code d'invitation. */
export async function invitantDuCode(code: string | null | undefined): Promise<string | null> {
  if (!codeValable(code)) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("liens_invitation")
    .select("profile_id")
    .eq("code", code)
    .maybeSingle<{ profile_id: string }>();
  return data?.profile_id ?? null;
}

/** Celui qui a invité le visiteur, d'après le lien qu'il a ouvert. */
export async function invitantDuVisiteur(): Promise<string | null> {
  const jar = await cookies();
  return invitantDuCode(jar.get(COOKIE_INVITATION)?.value);
}

/** Le code du lien personnel d'un membre, créé la première fois. */
export async function codeDInvitation(profileId: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const lire = async () =>
    (
      await admin
        .from("liens_invitation")
        .select("code")
        .eq("profile_id", profileId)
        .maybeSingle<{ code: string }>()
    ).data?.code ?? null;
  const existant = await lire();
  if (existant) return existant;
  for (let essai = 0; essai < 5; essai++) {
    const code = Array.from({ length: 8 }, () => LETTRES[randomInt(LETTRES.length)]).join("");
    const { error } = await admin.from("liens_invitation").insert({ profile_id: profileId, code });
    if (!error) return code;
    // Deux onglets en même temps : le lien vient d'être créé par l'autre.
    const depuis = await lire();
    if (depuis) return depuis;
  }
  return null;
}

/**
 * Inscription avec Google : le compte est créé par Google, sans passer par
 * notre formulaire. On note l'invitant juste après, au retour.
 */
export async function noterInvitation(inviteId: string): Promise<void> {
  const invitant = await invitantDuVisiteur();
  if (!invitant || invitant === inviteId) return;
  const admin = createAdminClient();
  if (!admin) return;
  await admin
    .from("recommandations")
    .upsert({ invite_id: inviteId, invitant_id: invitant }, { onConflict: "invite_id", ignoreDuplicates: true });
}

/** Ses avis paraissent-ils sans filtre ? (invité par une personne sûre) */
export async function estRecommande(profileId: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  const { data } = await admin.rpc("est_recommande", { p_profile: profileId });
  return data === true;
}

/**
 * « Invité par Prénom » : pour chaque membre, le prénom de celui qui l'a
 * invité. Prénom seul, comme partout où un membre en voit un autre.
 */
export async function invitantsDe(ids: string[]): Promise<Map<string, string>> {
  const resultat = new Map<string, string>();
  const uniques = [...new Set(ids.filter(Boolean))];
  const admin = createAdminClient();
  if (!admin || uniques.length === 0) return resultat;
  const { data: liens } = await admin
    .from("recommandations")
    .select("invite_id, invitant_id")
    .in("invite_id", uniques)
    .not("invitant_id", "is", null)
    .returns<{ invite_id: string; invitant_id: string }[]>();
  if (!liens || liens.length === 0) return resultat;
  const { data: profils } = await admin
    .from("profiles")
    .select("id, first_name, full_name")
    .in("id", [...new Set(liens.map((l) => l.invitant_id))])
    .returns<{ id: string; first_name: string | null; full_name: string | null }[]>();
  const prenoms = new Map(
    (profils ?? []).map((p) => [p.id, p.first_name?.trim() || p.full_name?.trim().split(/\s+/)[0] || ""]),
  );
  for (const l of liens) {
    const prenom = prenoms.get(l.invitant_id);
    if (prenom) resultat.set(l.invite_id, prenom);
  }
  return resultat;
}
