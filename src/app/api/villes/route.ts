import { chercherVilles } from "@/lib/villes";
import { createClient } from "@/lib/supabase/server";

/** Les villes proposées pendant la frappe, au dépôt d'un lieu (02/01/2027). Membres connectés seulement. */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response(null, { status: 401 });
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 60);
  return Response.json(chercherVilles(q), { headers: { "Cache-Control": "private, max-age=3600" } });
}
