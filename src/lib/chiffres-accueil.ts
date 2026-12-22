import { createClient } from "@/lib/supabase/server";

/**
 * Les chiffres de l'accueil (13/11/2026, Sarah) : ceux de l'accueil de
 * WFG 1, recomptés dans WFG 2 par la fonction chiffres_accueil (migration
 * 0268). Le calcul prend près d'une seconde : il est gardé une heure en
 * mémoire, l'accueil n'attend pas dessus à chaque visite.
 */
export type ChiffresAccueil = {
  talents: number;
  metiers: Record<string, number>;
  fiches: number;
  labellises: number;
  pays: number;
  /** Les talents par pays : code à deux lettres → nombre (0270). */
  pays_detail?: Record<string, number>;
  /** Les talents par pays et par métier : code → métier → nombre (0274). */
  pays_metiers?: Record<string, Record<string, number>>;
  signes: number;
};

const DUREE = 60 * 60 * 1000;
let garde: { chiffres: ChiffresAccueil; a: number } | null = null;

export async function chiffresAccueil(): Promise<ChiffresAccueil | null> {
  if (garde && Date.now() - garde.a < DUREE) return garde.chiffres;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chiffres_accueil");
  if (error || !data) {
    if (error) console.error("chiffres_accueil :", error.message);
    // Mieux vaut des chiffres d'il y a une heure que pas de chiffres.
    return garde?.chiffres ?? null;
  }
  garde = { chiffres: data as ChiffresAccueil, a: Date.now() };
  return garde.chiffres;
}

/**
 * Le nombre de mots-clés différents du site (04/12/2026, Sarah : « ajuster
 * automatiquement » le nombre écrit sous le titre de l'accueil). Chaque mot
 * est compté une fois (table keywords, lisible par tous), gardé une heure.
 */
let gardeMots: { n: number; a: number } | null = null;

export async function nombreMotsCles(): Promise<number | null> {
  if (gardeMots && Date.now() - gardeMots.a < DUREE) return gardeMots.n;
  const supabase = await createClient();
  const { count, error } = await supabase.from("keywords").select("id", { count: "exact", head: true });
  if (error || count === null) {
    if (error) console.error("nombreMotsCles :", error.message);
    return gardeMots?.n ?? null;
  }
  gardeMots = { n: count, a: Date.now() };
  return count;
}

/**
 * Le nombre de « thèmes » (04/12/2026, Sarah) : le même que sur la page de
 * l'adhésion (« recherche et nuage de … thèmes »), c'est-à-dire les mots
 * différents posés sur au moins un projet (fonction compter_fonds). Gardé
 * une heure.
 */
let gardeThemes: { n: number; a: number } | null = null;

export async function nombreThemes(): Promise<number | null> {
  if (gardeThemes && Date.now() - gardeThemes.a < DUREE) return gardeThemes.n;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("compter_fonds");
  const n = ((data ?? [])[0] as { mots_cles: number } | undefined)?.mots_cles;
  if (error || !n) {
    if (error) console.error("nombreThemes :", error.message);
    return gardeThemes?.n ?? null;
  }
  gardeThemes = { n, a: Date.now() };
  return n;
}

/**
 * Les auteurs, femmes et hommes (22/12/2026, Sarah : « Juste Auteur Homme /
 * Femme car on est proche du 50/50 ») : les membres qui portent au moins un
 * projet, deux totaux seulement (fonction auteurs_femmes_hommes, 0485).
 * Gardé une heure.
 */
export type AuteursFemmesHommes = { femmes: number; hommes: number };
let gardeAuteurs: { v: AuteursFemmesHommes; a: number } | null = null;

export async function auteursFemmesHommes(): Promise<AuteursFemmesHommes | null> {
  if (gardeAuteurs && Date.now() - gardeAuteurs.a < DUREE) return gardeAuteurs.v;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("auteurs_femmes_hommes");
  const v = data as AuteursFemmesHommes | null;
  if (error || !v || v.femmes + v.hommes === 0) {
    if (error) console.error("auteurs_femmes_hommes :", error.message);
    return gardeAuteurs?.v ?? null;
  }
  gardeAuteurs = { v, a: Date.now() };
  return v;
}

/**
 * Les notes des analyses (22/12/2026, Sarah : « 4,7 % de mauvaises notes »
 * sous « Scénarios analysés ») : analyses livrées et analyses notées 1 ou 2
 * étoiles (fonction notes_des_analyses, 0486). Gardé une heure.
 */
export type NotesDesAnalyses = { livrees: number; mauvaises: number; satisfaites: number };
let gardeNotes: { v: NotesDesAnalyses; a: number } | null = null;

export async function notesDesAnalyses(): Promise<NotesDesAnalyses | null> {
  if (gardeNotes && Date.now() - gardeNotes.a < DUREE) return gardeNotes.v;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("notes_des_analyses");
  const v = data as NotesDesAnalyses | null;
  if (error || !v || !v.livrees) {
    if (error) console.error("notes_des_analyses :", error.message);
    return gardeNotes?.v ?? null;
  }
  gardeNotes = { v, a: Date.now() };
  return v;
}

/** Un pourcentage à une décimale, à la française : 4,7 %. */
export function pourCent(part: number, total: number): string {
  return `${((100 * part) / total).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
}
