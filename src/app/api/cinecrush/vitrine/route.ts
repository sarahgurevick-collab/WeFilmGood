import { afficheDuFilm, filmsCitesReconnus } from "@/lib/affiches-films";
import { CINECRUSH_OUVERT, PREMIER_MOIS_SLATE, PROJET_ESSAI_CINECRUSH } from "@/lib/cinecrush-ouvert";
import { auteurFloute, ecranFloute, imageDuSlateFloutee, personnageFloute, reperesDeLaSemaine } from "@/lib/cinecrush-visiteur";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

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
  } else if (quoi === "slate") {
    // L'image floutée d'un projet du Slate : comme la page, ouverte à tous
    // après le lancement et à partir du premier mois, sinon à l'administration.
    const id = params.get("id") ?? "";
    const trouvee = /^[0-9a-f-]{36}$/i.test(id) ? await imageDuSlateFloutee(id) : null;
    if (trouvee) {
      // Avant le lancement, le faux projet d'essai se montre à tous, comme sur la page de la semaine.
      let permis = (CINECRUSH_OUVERT && trouvee.mois >= PREMIER_MOIS_SLATE) || trouvee.projet === PROJET_ESSAI_CINECRUSH ||
        // … comme les faux projets des mois d'essai, que le tableau montre à tous.
        (!CINECRUSH_OUVERT && trouvee.mois < PREMIER_MOIS_SLATE);
      if (!permis) {
        const supabase = await createClient();
        const { data: administre } = await supabase.rpc("is_admin");
        permis = administre === true;
      }
      if (permis) image = trouvee.image;
    }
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
