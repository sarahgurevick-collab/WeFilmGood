import { afficheDuFilm } from "@/lib/affiches-films";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * L'affiche d'un film préféré d'un CinéFan (09/12/2026, Sarah) : demandée
 * avec le film préféré lui-même (sa ligne dans profil_films_preferes), par
 * un membre connecté. L'affiche vient de TMDB et reste gardée sur le
 * serveur après la première demande. Sans affiche : 404, la page montre le
 * titre seul.
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response(null, { status: 401 });

  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  const { data: prefere } = await supabase
    .from("profil_films_preferes")
    .select("film_id")
    .eq("id", id)
    .maybeSingle<{ film_id: number | null }>();
  const admin = createAdminClient();
  if (!prefere?.film_id || !admin) return new Response(null, { status: 404 });

  const affiche = await afficheDuFilm(admin, prefere.film_id, true);
  if (!affiche) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(affiche), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" },
  });
}
