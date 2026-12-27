import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Le portrait de qui a réalisé le long métrage d'un CinéCrush (27/12/2026,
 * maquette de Sarah), posé depuis /admin/cinecrush. Comme l'affiche : demandé
 * avec la semaine du CinéCrush, jamais avec l'identifiant du film, pour tout
 * membre connecté ; une semaine à venir ne donne rien, sauf à l'administration.
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response(null, { status: 401 });

  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });

  const admin = createAdminClient();
  if (!admin) return new Response(null, { status: 404 });

  const [{ data: ligne }, { data: dimanche }, { data: estAdmin }] = await Promise.all([
    admin
      .from("cinecrush")
      .select("semaine, film:films_cnc(realisateur_portrait)")
      .eq("id", id)
      .maybeSingle<{ semaine: string; film: { realisateur_portrait: string | null } | null }>(),
    supabase.rpc("dimanche_de_la_semaine"),
    supabase.rpc("is_admin"),
  ]);
  const chemin = ligne?.film?.realisateur_portrait;
  if (!ligne || !chemin) return new Response(null, { status: 404 });
  if (estAdmin !== true && (typeof dimanche !== "string" || ligne.semaine > dimanche)) {
    return new Response(null, { status: 404 });
  }

  const { data: image } = await admin.storage.from("project-media").download(chemin);
  if (!image) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(await image.arrayBuffer()), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" },
  });
}
