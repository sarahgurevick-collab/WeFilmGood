import { afficheDuFilm } from "@/lib/affiches-films";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * L'affiche d'un film de la page « Film proche » (Sarah, 01/12/2026).
 * On la demande avec SON projet et la place du film sur les cercles, jamais
 * avec l'identifiant du film : la page d'un non-adhérent ne sait pas de quel
 * film il s'agit. Sans adhésion, l'affiche est floutée par le serveur (même
 * verrou que le match, /api/projets/match-flou) — fort, car une affiche
 * porte le titre du film.
 *
 * L'affiche vient de TMDB ; elle est gardée sur le serveur après la
 * première demande.
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response(null, { status: 401 });

  const params = new URL(request.url).searchParams;
  const projet = params.get("projet") ?? "";
  const cercle = Number(params.get("c"));
  const rang = Number(params.get("r"));
  if (!/^[0-9a-f-]{36}$/i.test(projet) || ![1, 2].includes(cercle) || !Number.isInteger(rang) || rang < 1 || rang > 14) {
    return new Response(null, { status: 404 });
  }

  const admin = createAdminClient();
  if (!admin) return new Response(null, { status: 404 });

  // Seuls l'auteur du projet et l'administration demandent ses affiches.
  const [{ data: proprietaire }, { data: estAdmin }] = await Promise.all([
    admin.from("projects").select("owner_id").eq("id", projet).maybeSingle<{ owner_id: string }>(),
    supabase.rpc("is_admin"),
  ]);
  if (estAdmin !== true && proprietaire?.owner_id !== user.id) return new Response(null, { status: 404 });
  const { data: adhesion } = estAdmin === true ? { data: true } : await supabase.rpc("a_une_adhesion_active", { p_profile_id: user.id });
  const net = adhesion === true;

  const { data: ligne } = await admin
    .from("projet_films_orbite")
    .select("film_id")
    .eq("project_id", projet)
    .eq("cercle", cercle)
    .eq("rang", rang)
    .maybeSingle<{ film_id: number }>();
  if (!ligne) return new Response(null, { status: 404 });

  const image = await afficheDuFilm(admin, ligne.film_id, net);
  if (!image) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(image), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" },
  });
}
