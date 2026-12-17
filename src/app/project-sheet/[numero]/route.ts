import { FICHES_REUNIES } from "@/data/anciennes-adresses";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Une fiche projet de l'ancien site (www.wefilmgood.com/project-sheet/123) :
 * on mène au même projet, retrouvé par son ancien numéro. La page du projet
 * décide ensuite qui peut la lire (connexion, adhésion). Fiche réunie avec une
 * autre : la fiche gardée. Projet inconnu : l'accueil, en renvoi provisoire. Voir src/data/anciennes-adresses.ts.
 */
export async function GET(_: Request, { params }: { params: Promise<{ numero: string }> }) {
  const { numero } = await params;
  const admin = createAdminClient();
  if (admin && /^\d{1,9}$/.test(numero)) {
    const { data } = await admin.from("projects").select("id").eq("legacy_id", FICHES_REUNIES[numero] ?? numero).limit(1).maybeSingle<{ id: string }>();
    if (data) return new Response(null, { status: 301, headers: { Location: `/projet/${data.id}` } });
  }
  return new Response(null, { status: 302, headers: { Location: "/" } });
}
