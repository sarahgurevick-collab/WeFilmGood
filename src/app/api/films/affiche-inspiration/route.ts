import { afficheDuFilm, filmsCitesReconnus, grandeAfficheDuFilm } from "@/lib/affiches-films";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * L'affiche d'un film cité par l'auteur, sur l'orbite « Inspirations » de la
 * fiche projet (Sarah, 07/12/2026 : « pourquoi il n'y a pas les affiches des
 * films ? Ils sont connus »). Demandée avec le projet et la place du film
 * dans la liste de l'auteur ; pour tout membre connecté, nette : les
 * inspirations sont ouvertes, même sur la fiche fermée (07/12).
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response(null, { status: 401 });

  const params = new URL(request.url).searchParams;
  const projet = params.get("projet") ?? "";
  const n = Number(params.get("n"));
  if (!/^[0-9a-f-]{36}$/i.test(projet) || !Number.isInteger(n) || n < 0 || n > 40) return new Response(null, { status: 404 });

  const admin = createAdminClient();
  if (!admin) return new Response(null, { status: 404 });

  // Un projet en ligne, ou le sien, ou celui qu'on a en lecture (12/12), ou l'administration.
  const { data: fiche } = await admin.from("projects").select("owner_id, is_public").eq("id", projet).maybeSingle<{ owner_id: string; is_public: boolean }>();
  if (!fiche) return new Response(null, { status: 404 });
  if (!fiche.is_public && fiche.owner_id !== user.id) {
    const { data: lecture } = await admin
      .from("reading_assignments")
      .select("id")
      .eq("project_id", projet)
      .eq("reader_id", user.id)
      .in("status", ["proposee", "en_cours", "rendue"])
      .limit(1);
    if (!lecture?.length) {
      const { data: estAdmin } = await supabase.rpc("is_admin");
      if (estAdmin !== true) return new Response(null, { status: 404 });
    }
  }

  const filmId = (await filmsCitesReconnus(admin, projet))[n]?.filmId;
  if (filmId == null) return new Response(null, { status: 404 });
  // « g=1 » : la grande, pour la fiche du film qui s'ouvre au clic.
  const image = params.get("g") === "1" ? await grandeAfficheDuFilm(admin, filmId) : await afficheDuFilm(admin, filmId, true);
  if (!image) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(image), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" },
  });
}
