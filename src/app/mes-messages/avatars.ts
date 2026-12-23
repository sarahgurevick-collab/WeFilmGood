import type { SupabaseClient } from "@supabase/supabase-js";
import { lettreDuMetier } from "@/lib/lettre-metier";
import { photoNette } from "@/lib/photo";
import { clientProfils } from "@/lib/supabase/admin";

export type AvatarDe = { src: string | null; lettre: string };

/** La photo de chaque correspondant, ou la lettre de son métier certifié. */
export async function avatarsDe(supabase: SupabaseClient, ids: string[]): Promise<Map<string, AvatarDe>> {
  const parId = new Map<string, AvatarDe>();
  if (ids.length === 0) return parId;
  const [{ data: profils }, { data: metiers }, { data: valides }] = await Promise.all([
    clientProfils(supabase).from("profiles").select("id, avatar_url").in("id", ids),
    supabase.from("profile_roles").select("profile_id, role_slug, role:roles(label_fr, position)").in("profile_id", ids),
    supabase.rpc("metiers_certifies", { p_ids: ids }),
  ]);
  // Qui écrit à un auteur ne se présente que sous un métier validé par
  // l'équipe (22/12/2026, Sarah : pas de « faux » producteur) : la lettre
  // est celle du métier certifié, sinon celle d'un métier d'écriture.
  const certifie = new Map(((valides ?? []) as { profile_id: string; libelles: string[] }[]).map((v) => [v.profile_id, v.libelles[0]]));
  const ECRITURE = ["scenariste", "romancier", "auteur_bd", "auteur_theatre", "documentaire", "podcast_audio", "jeux_video"];
  const premier = new Map<string, { label: string; position: number }>();
  for (const m of (metiers ?? []) as unknown as { profile_id: string; role_slug: string; role: { label_fr: string; position: number } | null }[]) {
    if (!m.role || m.role.position >= 90 || !ECRITURE.includes(m.role_slug)) continue;
    const deja = premier.get(m.profile_id);
    if (!deja || m.role.position < deja.position) premier.set(m.profile_id, { label: m.role.label_fr, position: m.role.position });
  }
  for (const p of (profils ?? []) as { id: string; avatar_url: string | null }[]) {
    parId.set(p.id, { src: photoNette(p.avatar_url), lettre: lettreDuMetier(certifie.get(p.id) ?? premier.get(p.id)?.label) || "?" });
  }
  return parId;
}
