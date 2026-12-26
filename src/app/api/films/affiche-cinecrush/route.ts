import { afficheDuFilm } from "@/lib/affiches-films";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * L'affiche du long métrage proposé avec un CinéCrush (26/12/2026, Sarah).
 * On la demande avec la semaine du CinéCrush, jamais avec l'identifiant du
 * film : la base de films reste fermée aux membres. Une semaine à venir ne
 * donne rien (« cela doit rester une surprise »), sauf à l'administration.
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
    admin.from("cinecrush").select("semaine, film_id").eq("id", id).maybeSingle<{ semaine: string; film_id: number | null }>(),
    supabase.rpc("dimanche_de_la_semaine"),
    supabase.rpc("is_admin"),
  ]);
  if (!ligne?.film_id) return new Response(null, { status: 404 });
  if (estAdmin !== true && (typeof dimanche !== "string" || ligne.semaine > dimanche)) {
    return new Response(null, { status: 404 });
  }

  const image = await afficheDuFilm(admin, ligne.film_id, true);
  if (!image) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(image), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" },
  });
}
