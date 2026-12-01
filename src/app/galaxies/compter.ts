import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { enTexte, variantesDeSens, vecteurs } from "@/lib/vecteurs";

export type DecompteRecherche = {
  projets: number;
  talents: number;
  personnages: number;
};

/**
 * Le décompte d'une recherche : trois nombres, jamais de contenu.
 *
 * Les mêmes nombres que dans les Galaxies (13/11, Sarah) : la base passe
 * par les mêmes recherches (migration 0264), et le sens complète les
 * projets comme dans rechercherProjets. Les trois nombres sont demandés
 * en même temps, pour ne pas attendre trois fois.
 */
export async function compterAvec(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  requete: string,
): Promise<DecompteRecherche> {
  const q = requete.trim();
  const vide = { projets: 0, talents: 0, personnages: 0 };
  if (!q) return vide;

  const vs = await vecteurs(variantesDeSens(q)).catch(() => [] as number[][]);
  const p_vecteurs = vs.length ? vs.map(enTexte) : null;
  const parties = ["projets", "talents", "personnages"] as const;
  const lignes = await Promise.all(
    parties.map(async (p_partie) => {
      const { data } = await supabase.rpc("compter_recherche", {
        q,
        p_vecteurs: p_partie === "projets" ? p_vecteurs : null,
        p_partie,
      });
      return ((data ?? [])[0] as DecompteRecherche | undefined) ?? vide;
    }),
  );
  return {
    projets: Number(lignes[0].projets),
    talents: Number(lignes[1].talents),
    personnages: Number(lignes[2].personnages),
  };
}
