import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Chemins qu'un lecteur peut atteindre. Tout le reste de la plateforme
 * lui est fermé : il n'a accès qu'aux textes qu'on lui confie. Un lecteur
 * qui veut déposer ses propres projets crée un profil auteur distinct,
 * avec une autre adresse email.
 */
const CHEMINS_LECTEUR = [
  "/lecteur",
  "/deconnexion",
  "/connexion",
  "/auth",
  "/cguv",
  // Le lien de désinscription des mailings, ouvert à tous.
  "/desinscription",
  // L'application installable (PWA) : manifeste, service worker et page
  // hors ligne, sans données. Sans cette exception, le service worker
  // d'un lecteur garderait en cache son espace privé au lieu de la page
  // hors ligne.
  "/manifest.webmanifest",
  "/sw.js",
  "/hors-ligne",
];

/**
 * Rafraîchit la session Supabase à chaque requête et propage les cookies.
 * Sans cela, un utilisateur connecté serait déconnecté dès l'expiration du jeton.
 */
export default async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  // La question « qui est là ? » du tchat (GET seulement) : sans elle, la
  // page ne sait pas que c'est un lecteur et lui montre le formulaire des
  // visiteurs et le globe de traduction.
  const dejaAutorise =
    (request.method === "GET" && path === "/api/assistant") ||
    // Le PDF du coffre (09/12) : l'adresse est signée et bonne une heure,
    // c'est la page du lecteur qui la lui donne.
    (request.method === "GET" && path === "/api/pdf") ||
    CHEMINS_LECTEUR.some((p) => path === p || path.startsWith(`${p}/`));

  if (user && !dejaAutorise) {
    const versGalaxies = path === "/galaxies" || path.startsWith("/galaxies/");
    const [{ data: role }, { data: isAdmin }, { data: fiche }] = await Promise.all([
      supabase
        .from("profile_roles")
        .select("role_slug")
        .eq("profile_id", user.id)
        .eq("role_slug", "lecteur")
        .maybeSingle(),
      supabase.rpc("is_admin"),
      versGalaxies
        ? supabase.from("profiles").select("category").eq("id", user.id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    // Un administrateur qui porterait aussi le rôle lecteur garde ses
    // accès : la restriction ne doit pas pouvoir enfermer l'admin dehors.
    if (role && !isAdmin) {
      return NextResponse.redirect(new URL("/lecteur", request.url));
    }

    // Les Galaxies sont aux PRO (16/12/2026, Sarah : « Un CinéFan n'a pas
    // accès à la page des Galaxies ») : le CinéFan arrive au CinéCrush.
    if (versGalaxies && fiche?.category === "cinephile" && !isAdmin) {
      return NextResponse.redirect(new URL("/cinecrush", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
