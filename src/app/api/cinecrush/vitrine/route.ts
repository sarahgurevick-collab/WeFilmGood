import { afficheDuFilm, filmsCitesReconnus } from "@/lib/affiches-films";
import { auteurFloute, ecranFloute, personnageFloute, reperesDeLaSemaine } from "@/lib/cinecrush-visiteur";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Les images de la page CinéCrush du visiteur sans compte (29/12/2026,
 * Sarah) : l'écran du StoryPitch et les visages des personnages, FLOUTÉS par
 * le serveur ; les affiches du long métrage et des films d'inspiration,
 * nettes (des films sortis). Rien n'est demandé par un identifiant de projet
 * ou de film : seulement ce que montre le CinéCrush de la semaine.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const quoi = params.get("quoi");
  let image: Buffer | null = null;

  if (quoi === "ecran") image = await ecranFloute();
  else if (quoi === "auteur") image = await auteurFloute();
  else if (quoi === "perso") {
    const id = params.get("id") ?? "";
    if (/^[0-9a-f-]{36}$/i.test(id)) image = await personnageFloute(id);
  } else if (quoi === "film" || quoi === "inspiration") {
    const admin = createAdminClient();
    const reperes = admin ? await reperesDeLaSemaine() : null;
    if (admin && reperes) {
      let filmId: number | null = null;
      if (quoi === "film") filmId = reperes.film;
      else {
        const n = Number(params.get("n"));
        if (Number.isInteger(n) && n >= 0 && n <= 40) filmId = (await filmsCitesReconnus(admin, reperes.projet))[n]?.filmId ?? null;
      }
      if (filmId != null) image = await afficheDuFilm(admin, filmId, true);
    }
  }
  if (!image) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(image), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600" },
  });
}
