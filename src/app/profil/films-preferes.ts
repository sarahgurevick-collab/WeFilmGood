"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type FilmTrouve = { film_id: number; titre: string; annee: number | null; realisateur: string | null };
export type FilmPrefere = { id: string; titre: string; film_id: number | null };

/**
 * Les 3 films préférés du CinéFan (09/12/2026, Sarah ; 0396) : la même
 * recherche que les films proches de l'auteur (chercher_film_par_titre),
 * un film de la base ou un titre gardé tel qu'écrit, trois au plus.
 * Chaque geste s'enregistre aussitôt.
 */
export async function chercherFilmPrefere(saisie: string): Promise<FilmTrouve[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("chercher_film_par_titre", { p_titre: saisie.slice(0, 100) });
  return (data ?? []) as FilmTrouve[];
}

export async function ajouterFilmPrefere(titre: string, filmId: number | null): Promise<{ ok: boolean; films: FilmPrefere[] }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const propre = titre.replace(/\s+/g, " ").trim().slice(0, 200);
  if (!user || !propre) return { ok: false, films: [] };
  const { error } = await supabase.from("profil_films_preferes").insert({
    profile_id: user.id,
    titre: propre,
    film_id: Number.isInteger(filmId) ? filmId : null,
  });
  revalidatePath("/profil");
  // 23505 : déjà choisi, rien à faire.
  return { ok: !error || error.code === "23505", films: await lister(supabase, user.id) };
}

export async function retirerFilmPrefere(id: string): Promise<{ ok: boolean; films: FilmPrefere[] }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, films: [] };
  const { error } = await supabase.from("profil_films_preferes").delete().eq("id", id).eq("profile_id", user.id);
  revalidatePath("/profil");
  return { ok: !error, films: await lister(supabase, user.id) };
}

async function lister(supabase: Awaited<ReturnType<typeof createClient>>, profileId: string): Promise<FilmPrefere[]> {
  const { data } = await supabase
    .from("profil_films_preferes")
    .select("id, titre, film_id")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: true })
    .returns<FilmPrefere[]>();
  return data ?? [];
}
