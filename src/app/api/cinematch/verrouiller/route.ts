import { enregistrerReponses, verrouillerSiAssez, type ReponseTambour } from "@/app/profil/cinematch-reponses";
import { createClient } from "@/lib/supabase/server";

/**
 * Le CinéMatch de « Mon profil » quand on quitte la page (onglet fermé,
 * page rechargée) : le navigateur envoie ici, en partant, les réponses pas
 * encore enregistrées, puis le verrou se pose (06/12/2026, Sarah : « Oui, à
 * la fermeture »). Une route plutôt qu'une action serveur : seul l'envoi
 * « sendBeacon » part à coup sûr pendant que la page se ferme.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response(null, { status: 401 });

  let reponses: ReponseTambour[] = [];
  try {
    const corps = (await request.json()) as { reponses?: unknown };
    if (Array.isArray(corps.reponses)) {
      reponses = corps.reponses
        .filter((r): r is ReponseTambour => !!r && typeof r === "object" && typeof (r as ReponseTambour).cle === "string")
        .slice(0, 30)
        .map((r) => ({ cle: r.cle, liste: String(r.liste ?? ""), libre: String(r.libre ?? "") }));
    }
  } catch {
    // Pas de corps : on pose seulement le verrou.
  }

  await enregistrerReponses(supabase, user.id, reponses);
  await verrouillerSiAssez(supabase, user.id);
  return new Response(null, { status: 204 });
}
