"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { IMAGES, deposerImage, recadrerEn16x9, retirerImages } from "@/app/projet/[id]/fichiers";

const ECHEC = "L'image n'a pas pu être enregistrée. Réessaie dans un instant.";
/** Le nom donné aux images posées d'ici : elles seules se remplacent d'un clic. */
const PREFIXE = "pixabay-";
/** Le nom des photos choisies sur l'ordinateur : elles aussi se remplacent d'un clic. */
const PREFIXE_CHOISIE = "choisie-";
const estPosee = (nom: string | null) => !!nom && (nom.startsWith(PREFIXE) || nom.startsWith(PREFIXE_CHOISIE));

/**
 * Un clic sur une photo proposée : elle devient l'image de présentation du
 * projet. La grande image est redemandée à Pixabay au moment du clic ; si
 * la banque ne répond pas, rien n'est posé. Renvoie un message en cas
 * d'échec, null si tout est enregistré.
 */
export async function poserImageProposee(projectId: string, sourceId: number): Promise<string | null> {
  const supabase = await createClient();
  const { data: estAdmin } = await supabase.rpc("is_admin");
  if (estAdmin !== true) return ECHEC;
  const admin = createAdminClient();
  const cle = process.env.PIXABAY_API_KEY;
  if (!admin || !cle) return ECHEC;

  const [{ data: proposition }, { data: projet }, { data: actuelles, error: lecture }] = await Promise.all([
    admin.from("images_projets_proposees").select("photos").eq("project_id", projectId).maybeSingle(),
    admin.from("projects").select("owner_id").eq("id", projectId).maybeSingle(),
    admin
      .from("project_files")
      .select("id, storage_path, original_name")
      .eq("project_id", projectId)
      .in("kind", ["vignette", "vignette_origine"]),
  ]);
  const photos = (proposition?.photos ?? []) as { source_id: number }[];
  if (!projet || lecture || !photos.some((p) => p.source_id === sourceId)) return ECHEC;
  // Une image déposée entre-temps par l'auteur ne se remplace jamais d'ici.
  const anciennes = actuelles ?? [];
  if (anciennes.some((a) => !estPosee(a.original_name as string | null))) {
    return "Ce projet a déjà une image.";
  }

  let fichier: File;
  try {
    const reponse = await fetch(`https://pixabay.com/api/?key=${cle}&id=${sourceId}`, { cache: "no-store" });
    if (!reponse.ok) throw new Error(`Pixabay ${reponse.status}`);
    const adresse = (await reponse.json()).hits?.[0]?.largeImageURL as string | undefined;
    if (!adresse) throw new Error("photo absente de la banque");
    const image = await fetch(adresse, { cache: "no-store" });
    if (!image.ok) throw new Error(`image ${image.status}`);
    fichier = new File([await image.arrayBuffer()], `${PREFIXE}${sourceId}.jpg`, { type: "image/jpeg" });
  } catch (e) {
    console.error("Photo proposée introuvable :", e instanceof Error ? e.message : "erreur");
    return ECHEC;
  }

  return enregistrerImage(admin, projet.owner_id, projectId, fichier, anciennes);
}

type Ancienne = { id: unknown; storage_path: unknown; original_name: unknown };

/** Dépose l'image (recadrée en 16/9, au centre), l'inscrit sur le projet et retire les anciennes posées d'ici. */
async function enregistrerImage(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  ownerId: string,
  projectId: string,
  fichier: File,
  anciennes: Ancienne[],
): Promise<string | null> {
  const origine = await deposerImage(admin, ownerId, projectId, fichier, "vignette");
  if (!origine) return ECHEC;
  const copie = await recadrerEn16x9(admin, ownerId, projectId, origine, 50, 50);
  if (!copie) {
    await retirerImages(admin, [origine]);
    return ECHEC;
  }
  const { error } = await admin.from("project_files").insert([
    { project_id: projectId, storage_path: copie, kind: "vignette", original_name: fichier.name },
    { project_id: projectId, storage_path: origine, kind: "vignette_origine", original_name: fichier.name },
  ]);
  if (error) {
    console.error("Image proposée non enregistrée :", error.message);
    await retirerImages(admin, [origine, copie]);
    return ECHEC;
  }
  if (anciennes.length) {
    await admin.from("project_files").delete().in("id", anciennes.map((a) => a.id));
    await retirerImages(admin, anciennes.map((a) => a.storage_path as string));
  }
  return null;
}

/**
 * Une photo choisie sur l'ordinateur quand aucune des trois propositions ne
 * convient (17/12, Sarah : « je ne sais pas comment proposer une photo »).
 * Mêmes règles qu'un clic sur une proposition : réservé à l'administration,
 * et une image déposée par l'auteur n'est jamais remplacée.
 */
export async function poserImageChoisie(projectId: string, formData: FormData): Promise<string | null> {
  const supabase = await createClient();
  const { data: estAdmin } = await supabase.rpc("is_admin");
  if (estAdmin !== true) return ECHEC;
  const admin = createAdminClient();
  const photo = formData.get("photo");
  if (!admin || !(photo instanceof File) || photo.size === 0) return "Choisis d'abord une photo.";
  if (!IMAGES.includes(photo.type)) return "La photo doit être une image JPG, PNG, WebP ou AVIF.";

  const [{ data: projet }, { data: actuelles, error: lecture }] = await Promise.all([
    admin.from("projects").select("owner_id").eq("id", projectId).maybeSingle(),
    admin
      .from("project_files")
      .select("id, storage_path, original_name")
      .eq("project_id", projectId)
      .in("kind", ["vignette", "vignette_origine"]),
  ]);
  if (!projet || lecture) return ECHEC;
  const anciennes = actuelles ?? [];
  if (anciennes.some((a) => !estPosee(a.original_name as string | null))) return "Ce projet a déjà une image.";

  const extension = photo.type === "image/png" ? "png" : photo.type === "image/webp" ? "webp" : photo.type === "image/avif" ? "avif" : "jpg";
  const fichier = new File([await photo.arrayBuffer()], `${PREFIXE_CHOISIE}${Date.now()}.${extension}`, { type: photo.type });
  return enregistrerImage(admin, projet.owner_id, projectId, fichier, anciennes);
}
