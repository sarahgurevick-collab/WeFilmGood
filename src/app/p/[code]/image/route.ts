import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * L'image de la carte postale (03/12/2026, Sarah) : une adresse qui dure,
 * pour l'email du lien de partage. Les liens du stockage expirent au bout
 * d'une heure ; celle-ci reste bonne tant que le lien de partage est actif,
 * et s'éteint avec lui. Elle ne donne que la vignette, déjà visible sur la
 * page de partage.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_shared_project", { p_code: code });
  const chemin = ((data ?? []) as { vignette_path: string | null }[])[0]?.vignette_path;
  const service = createAdminClient();
  if (!chemin || !service) return new Response(null, { status: 404 });

  const { data: fichier } = await service.storage.from("project-media").download(chemin);
  if (!fichier) return new Response(null, { status: 404 });
  try {
    const image = await sharp(Buffer.from(await fichier.arrayBuffer()))
      .rotate()
      .resize({ width: 1040, withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();
    return new Response(new Uint8Array(image), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" },
    });
  } catch (e) {
    console.error("Image de la carte postale", code, e);
    return new Response(null, { status: 404 });
  }
}
