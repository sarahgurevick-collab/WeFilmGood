import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import sharp from "sharp";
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
const DOSSIER = path.join(homedir(), "cache", "affiches-films");
const LARGEUR = 240;
const HAUTEUR = 360;
const FLOU = 18;

type Film = { id: number; tmdb_id: number | null; source: string; brut: { tmdb?: number } | null; affiche_tmdb: string | null };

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

  const fichier = path.join(DOSSIER, `${ligne.film_id}${net ? "" : "-flou"}.jpg`);
  let image: Buffer | null = null;
  try {
    image = await readFile(fichier);
  } catch {
    image = await fabriquer(admin, ligne.film_id, net);
  }
  if (!image) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(image), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" },
  });
}

/** Va chercher l'affiche chez TMDB, garde la nette et la floutée, renvoie celle demandée. */
async function fabriquer(admin: NonNullable<ReturnType<typeof createAdminClient>>, filmId: number, net: boolean): Promise<Buffer | null> {
  const { data: film } = await admin
    .from("films_cnc")
    .select("id, tmdb_id, source, brut, affiche_tmdb")
    .eq("id", filmId)
    .maybeSingle<Film>();
  if (!film || film.affiche_tmdb === "") return null;

  let chemin = film.affiche_tmdb;
  if (!chemin) {
    const serie = film.source === "tmdb-serie";
    const numero = serie ? film.brut?.tmdb : film.tmdb_id;
    const jeton = process.env.TMDB_READ_TOKEN;
    if (!numero || !jeton) return null;
    try {
      const r = await fetch(`https://api.themoviedb.org/3/${serie ? "tv" : "movie"}/${numero}?language=fr-FR`, {
        headers: { Authorization: `Bearer ${jeton}` },
        signal: AbortSignal.timeout(8000),
      });
      // Une panne passagère de TMDB ne doit pas faire croire qu'il n'y a pas d'affiche.
      if (!r.ok && r.status !== 404) return null;
      chemin = r.ok ? (((await r.json()) as { poster_path?: string | null }).poster_path ?? "") : "";
    } catch {
      return null;
    }
    await admin.from("films_cnc").update({ affiche_tmdb: chemin }).eq("id", filmId);
    if (!chemin) return null;
  }

  try {
    const r = await fetch(`https://image.tmdb.org/t/p/w342${chemin}`, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    const nette = await sharp(Buffer.from(await r.arrayBuffer()))
      .resize(LARGEUR, HAUTEUR, { fit: "cover" })
      .jpeg({ quality: 78 })
      .toBuffer();
    const floue = await sharp(nette).blur(FLOU).jpeg({ quality: 55 }).toBuffer();
    await mkdir(DOSSIER, { recursive: true });
    await Promise.all([
      writeFile(path.join(DOSSIER, `${filmId}.jpg`), nette),
      writeFile(path.join(DOSSIER, `${filmId}-flou.jpg`), floue),
    ]);
    return net ? nette : floue;
  } catch (e) {
    console.error("Affiche d'un film proche", filmId, e);
    return null;
  }
}
