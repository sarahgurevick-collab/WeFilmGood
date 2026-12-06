import type { SupabaseClient } from "@supabase/supabase-js";
import PageShell from "@/components/PageShell";
import { clientCartes } from "@/lib/supabase/admin";
import CouvertureProjet from "./CouvertureProjet";

/**
 * La page d'un projet que le membre ne peut pas ouvrir sans adhésion
 * (15/11, Sarah : « comme sur WFG 1 ») : la carte du projet — image et
 * tagline, jamais le titre (anti-siphonnage, 12/11).
 *
 * Depuis le 06/12 (Sarah), c'est la couverture de la fiche projet, sans
 * titre ni repères : « Ouvrir avec ☀ N » s'il reste des soleils achetés,
 * sinon « Packs soleils ☀ 0 », qui ouvre la fenêtre du Pack Soleils. Plus
 * de bouton vers l'adhésion (Sarah : « S'il n'a pas adhéré c'est qu'il ne
 * le souhaite pas. Propose un pack ») : l'adhésion n'est proposée qu'au
 * moment d'acheter, parce qu'elle rend le pack moins cher.
 */
export default async function FicheFermee({
  supabase,
  projetId,
}: {
  supabase: SupabaseClient;
  projetId: string;
}) {
  const { data: carte } = await clientCartes(supabase)
    .from("projects")
    .select("tagline, bandeau, files:project_files(storage_path, kind)")
    .eq("id", projetId)
    .eq("is_public", true)
    .maybeSingle<{ tagline: string | null; bandeau: string | null; files: { storage_path: string; kind: string }[] | null }>();

  // Des soleils achetés (Pack Soleils, 16/11) ouvrent le projet, même sans adhésion.
  const { data: restants } = await supabase.rpc("soleils_pack_restants");
  const nombre = (restants as number | null) ?? 0;

  const chemin = (carte?.files ?? []).filter((f) => f.kind === "vignette").at(-1)?.storage_path;
  const { data: signe } = chemin
    ? await supabase.storage.from("project-media").createSignedUrl(chemin, 60 * 60)
    : { data: null };

  return (
    <PageShell nav="pitchotheque" connecte>
      <CouvertureProjet
        projetId={projetId}
        image={signe?.signedUrl ?? null}
        tagline={carte?.tagline}
        bandeau={carte?.bandeau}
        soleil={{ gravity: nombre > 0 ? { etat: "pack", restants: nombre } : { etat: "sans_adhesion" }, nombre }}
        adherent={false}
        favori={null}
      />
    </PageShell>
  );
}
