import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Le match offert du mois (Sarah, 12/12/2026 : « une fois par mois, à chaque
 * 7 euros, pour les adhérents seulement »). Les boutons « Voir la fiche » et
 * « Écrire à l'auteur » de la carte du match passent par ici tant que la
 * fiche du match n'est pas ouverte : la base ouvre la fiche pour de bon
 * (ouvrir_match_offert, 0446) si le match du mois n'a pas encore servi, puis
 * on arrive sur la fiche ou sur le message. Sinon on arrive sur la fiche
 * telle qu'elle est pour tout membre : elle s'ouvre avec un soleil.
 *
 * On demande avec SON projet : la base retrouve le match.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("projet") ?? "";
  const versMessage = url.searchParams.get("vers") === "message";
  // Derrière le serveur frontal, l'adresse reçue est celle de la machine : on prend celle du site.
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://app.wefilmgood.com";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.redirect(new URL("/mes-projets", base));

  const supabase = await createClient();
  const { data: ouvert } = await supabase.rpc("ouvrir_match_offert", { p_project: id });
  if (typeof ouvert === "string") {
    return NextResponse.redirect(new URL(versMessage ? `/mes-messages/nouveau?projet=${ouvert}` : `/projet/${ouvert}`, base));
  }
  // Rien d'offert : la fiche du match, comme pour tout membre.
  const { data: match } = await supabase.rpc("mon_match", { p_project: id });
  const cible = (match as { projet?: { id?: string } | null } | null)?.projet?.id;
  return NextResponse.redirect(new URL(cible ? `/projet/${cible}` : "/mes-projets", base));
}
