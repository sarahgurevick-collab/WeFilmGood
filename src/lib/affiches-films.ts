import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import sharp from "sharp";

/**
 * Les affiches des films (TMDB), gardées sur le serveur après la première
 * demande : la nette et la floutée. Servies par /api/films/affiche (page
 * « Film proche ») et /api/films/affiche-inspiration (fiche projet).
 */
const DOSSIER = path.join(homedir(), "cache", "affiches-films");
const LARGEUR = 240;
const HAUTEUR = 360;
const FLOU = 18;

import type { SupabaseClient } from "@supabase/supabase-js";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = SupabaseClient<any, any, any>;
type Film = { id: number; tmdb_id: number | null; source: string; brut: { tmdb?: number } | null; affiche_tmdb: string | null };

/** L'affiche d'un film, nette ou floutée ; rien si le film n'en a pas. */
export async function afficheDuFilm(admin: Admin, filmId: number, net: boolean): Promise<Buffer | null> {
  try {
    return await readFile(path.join(DOSSIER, `${filmId}${net ? "" : "-flou"}.jpg`));
  } catch {
    return fabriquer(admin, filmId, net);
  }
}

/**
 * La même affiche en grand (600 × 900), pour la fiche du film qui s'ouvre
 * au clic sur la fiche projet (07/12, Sarah). Toujours nette.
 */
export async function grandeAfficheDuFilm(admin: Admin, filmId: number): Promise<Buffer | null> {
  const fichier = path.join(DOSSIER, `${filmId}-grand.jpg`);
  try {
    return await readFile(fichier);
  } catch {
    // La petite d'abord : c'est elle qui note l'adresse de l'affiche chez TMDB.
    if (!(await afficheDuFilm(admin, filmId, true))) return null;
    const { data: film } = await admin.from("films_cnc").select("affiche_tmdb").eq("id", filmId).maybeSingle<{ affiche_tmdb: string | null }>();
    if (!film?.affiche_tmdb) return null;
    try {
      const r = await fetch(`https://image.tmdb.org/t/p/w780${film.affiche_tmdb}`, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) return null;
      const grande = await sharp(Buffer.from(await r.arrayBuffer()))
        .resize(600, 900, { fit: "cover" })
        .jpeg({ quality: 82 })
        .toBuffer();
      await mkdir(DOSSIER, { recursive: true });
      await writeFile(fichier, grande);
      return grande;
    } catch (e) {
      console.error("Grande affiche d'un film", filmId, e);
      return null;
    }
  }
}

/**
 * Les films cités par l'auteur d'un projet (page Documents), dans son ordre,
 * chacun avec le film reconnu dans la base quand il y en a un : celui que
 * l'auteur a choisi dans la liste, sinon le seul film qui porte exactement
 * ce titre (deux films du même titre : on ne devine pas).
 */
export async function filmsCitesReconnus(admin: Admin, projectId: string): Promise<{ titre: string; filmId: number | null }[]> {
  const { data: cites } = await admin
    .from("projet_films_proches")
    .select("titre, film_id")
    .eq("project_id", projectId)
    .order("created_at")
    .returns<{ titre: string; film_id: number | null }[]>();
  return Promise.all(
    (cites ?? []).map(async (c) => {
      if (c.film_id != null) return { titre: c.titre, filmId: c.film_id };
      const { data: memes } = await admin
        .from("films_cnc")
        .select("id")
        .ilike("titre", c.titre.trim().replace(/[%_\\]/g, (x) => "\\" + x))
        .limit(2)
        .returns<{ id: number }[]>();
      return { titre: c.titre, filmId: memes?.length === 1 ? memes[0].id : null };
    }),
  );
}

/** Va chercher l'affiche chez TMDB, garde la nette et la floutée, renvoie celle demandée. */
async function fabriquer(admin: Admin, filmId: number, net: boolean): Promise<Buffer | null> {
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
