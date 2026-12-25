import { NextResponse, type NextRequest } from "next/server";
import { HOTE } from "@/lib/adresse-du-site";
import { COOKIE_INVITATION, DUREE_INVITATION, invitantDuCode } from "@/lib/recommandations";

/**
 * Le lien personnel d'un membre (25/12/2026, Sarah : « comment voir qui
 * recommande qui »). Il mène à l'accueil, où le visiteur s'inscrit comme
 * tout le monde ; son navigateur retient trente jours qui l'a invité. Un
 * code inconnu mène à l'accueil aussi, sans rien retenir.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  // Derrière nginx, l'origine de la requête vaut localhost : on reprend
  // l'hôte transmis, comme au retour de Google (auth/callback).
  const hote = request.headers.get("host") ?? HOTE;
  const protocole =
    request.headers.get("x-forwarded-proto") ?? (hote.startsWith("localhost") ? "http" : "https");
  const reponse = NextResponse.redirect(new URL("/", `${protocole}://${hote}`));
  const propre = code.trim().toLowerCase();
  if (await invitantDuCode(propre)) {
    reponse.cookies.set(COOKIE_INVITATION, propre, {
      maxAge: DUREE_INVITATION,
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: protocole === "https",
    });
  }
  return reponse;
}
