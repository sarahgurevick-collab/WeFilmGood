import type { SupabaseClient } from "@supabase/supabase-js";
import { signerImages } from "./fichiers";

export type AutreProjet = { id: string; titre: string; image: string };

/**
 * « Mes autres projets » (Sarah, 07/12/2026 : « il me semble important
 * d'afficher les autres fiches projet d'un auteur car c'est son univers ») :
 * les autres projets en ligne du porteur, pour la dernière ligne du rouleau.
 * Seulement ceux qui ont une image (« pas d'image, pas de pitchothèque ») ;
 * les sélectionnés ou labellisés d'abord, puis les plus récents ; huit au plus.
 *
 * `lecteur` lit avec la clé du serveur : toujours filtrer is_public soi-même.
 */
export async function autresProjetsDuPorteur(lecteur: SupabaseClient, porteur: string, saufProjet: string): Promise<AutreProjet[]> {
  const { data } = await lecteur
    .from("projects")
    .select("id, title, status, created_at, files:project_files(storage_path, kind, uploaded_at), selections:project_selections(libelle)")
    .eq("owner_id", porteur)
    .eq("is_public", true)
    .neq("id", saufProjet)
    .returns<
      {
        id: string;
        title: string | null;
        status: string | null;
        created_at: string | null;
        files: { storage_path: string; kind: string; uploaded_at: string | null }[] | null;
        selections: { libelle: string }[] | null;
      }[]
    >();
  const avecImage = (data ?? [])
    .map((p) => ({
      id: p.id,
      titre: p.title ?? "",
      distingue: p.status === "labellise" || (p.selections ?? []).length > 0,
      date: p.created_at ?? "",
      chemin: [...(p.files ?? [])]
        .filter((f) => f.kind === "vignette")
        .sort((a, b) => (a.uploaded_at ?? "").localeCompare(b.uploaded_at ?? ""))
        .at(-1)?.storage_path,
    }))
    .filter((p): p is typeof p & { chemin: string } => Boolean(p.chemin))
    .sort((a, b) => Number(b.distingue) - Number(a.distingue) || b.date.localeCompare(a.date))
    .slice(0, 8);
  if (avecImage.length === 0) return [];
  const urls = await signerImages(lecteur, avecImage.map((p) => p.chemin));
  return avecImage.flatMap((p) => {
    const image = urls.get(p.chemin);
    return image ? [{ id: p.id, titre: p.titre, image }] : [];
  });
}
