import "server-only";

import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promises as fs, openSync } from "node:fs";
import path from "node:path";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Les exports officiels Facebook des pages MdS et WeFilmGood, déposés par
 * Sarah depuis /admin/photos (24/10/2026). Le .zip arrive par morceaux de
 * 8 Mo dans ~/photos-facebook/depots/<id>/, puis le script
 * scripts/importer-photos-facebook.mjs range les photos dans le bucket
 * photos-archives (sauvegardé chaque nuit) et la table photos_archives.
 */

export const DOSSIER = process.env.PHOTOS_FACEBOOK_DIR ?? "/home/wfg/photos-facebook/depots";
export const TAILLE_MAX = 20 * 1024 * 1024 * 1024;
export const TAILLE_MORCEAU = 8 * 1024 * 1024;
export const BUCKET = "photos-archives";

export type Source = "mds" | "wefilmgood";
export const NOM_SOURCE: Record<Source, string> = { mds: "Maison des Scénaristes", wefilmgood: "WeFilmGood" };

export type EtatDepot = {
  id: string;
  source: Source;
  nom: string;
  taille: number;
  recu: number;
  etat: "envoi" | "recu" | "import" | "fini" | "echec";
  cree_le: string;
  total?: number;
  importees?: number;
  ignorees?: number;
  echecs?: number;
  erreur?: string | null;
};

export async function estAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_admin");
  return data === true;
}

const valide = (id: string) => /^[0-9a-f-]{36}$/.test(id);
const dossierDe = (id: string) => path.join(DOSSIER, id);
export const cheminZip = (id: string) => path.join(dossierDe(id), "export.zip");

export async function lireEtat(id: string): Promise<EtatDepot | null> {
  if (!valide(id)) return null;
  try {
    return JSON.parse(await fs.readFile(path.join(dossierDe(id), "etat.json"), "utf8")) as EtatDepot;
  } catch {
    return null;
  }
}

export async function ecrireEtat(e: EtatDepot) {
  await fs.writeFile(path.join(dossierDe(e.id), "etat.json"), JSON.stringify(e, null, 2));
}

export async function ouvrirDepot(source: Source, nom: string, taille: number): Promise<EtatDepot> {
  const id = randomUUID();
  await fs.mkdir(dossierDe(id), { recursive: true });
  const e: EtatDepot = { id, source, nom: nom.slice(0, 200), taille, recu: 0, etat: "envoi", cree_le: new Date().toISOString() };
  await ecrireEtat(e);
  return e;
}

export async function listerDepots(): Promise<EtatDepot[]> {
  let noms: string[] = [];
  try {
    noms = await fs.readdir(DOSSIER);
  } catch {
    return [];
  }
  const tous = await Promise.all(noms.map(lireEtat));
  return tous.filter((e): e is EtatDepot => !!e).sort((a, b) => b.cree_le.localeCompare(a.cree_le));
}

/** Lance le rangement des photos, détaché du site : il continue même si la page se ferme. */
export function lancerImport(id: string) {
  const racine = process.cwd();
  const journal = openSync(path.join(dossierDe(id), "import.log"), "a");
  const p = spawn(process.execPath, [path.join(racine, "scripts/importer-photos-facebook.mjs"), dossierDe(id)], {
    cwd: racine,
    detached: true,
    stdio: ["ignore", journal, journal],
  });
  p.unref();
}

/**
 * L'année d'une photo : celle écrite dans le nom de l'album (« Cannes 2012 »,
 * « @Clermont2023 »), sinon l'année où elle a été publiée sur Facebook.
 */
export function anneeDePhoto(album: string, priseLe: string | null): number | null {
  const m = album.match(/(?:^|\D)(20[1-3]\d)(?!\d)/);
  if (m) return Number(m[1]);
  return priseLe ? new Date(priseLe).getFullYear() : null;
}

/** ordre : le moment de la prise de vue, pour ranger l'album de l'année. */
export type PhotoAnnee = { vignette: string; grand: string; alt: string; ordre: number };

/**
 * Les photos cochées par Sarah, rangées par année, pour la frise « Notre
 * histoire » (24/10/2026). Tirées dans un ordre au hasard à chaque
 * affichage : la frise change d'elle-même d'une visite à l'autre.
 */
export async function photosCocheesParAnnee(): Promise<Record<number, PhotoAnnee[]>> {
  const admin = createAdminClient();
  if (!admin) return {};
  const { data } = await admin
    .from("photos_archives")
    .select("album, prise_le, legende, chemin, chemin_vignette")
    .eq("en_ligne", true)
    .limit(5000);
  const lignes = (data ?? []) as { album: string; prise_le: string | null; legende: string | null; chemin: string; chemin_vignette: string }[];
  if (lignes.length === 0) return {};
  const liens = await liensSignes(lignes.flatMap((l) => [l.chemin_vignette, l.chemin]));
  const resultat: Record<number, PhotoAnnee[]> = {};
  for (const l of lignes) {
    const annee = anneeDePhoto(l.album, l.prise_le);
    const vignette = liens.get(l.chemin_vignette);
    const grand = liens.get(l.chemin);
    if (!annee || !vignette || !grand) continue;
    (resultat[annee] ??= []).push({ vignette, grand, alt: l.album, ordre: l.prise_le ? Date.parse(l.prise_le) : 0 });
  }
  for (const liste of Object.values(resultat)) {
    for (let i = liste.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [liste[i], liste[j]] = [liste[j], liste[i]];
    }
  }
  return resultat;
}

type LigneArchive = { album: string; prise_le: string | null; legende_site: string | null; chemin: string; chemin_vignette: string };

/** Toutes les photos de l'archive (sauf les supprimées), cochées ou non, lues par paquets de 1 000. */
async function toutesLesPhotos(): Promise<LigneArchive[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const lignes: LigneArchive[] = [];
  for (let debut = 0; debut < 50000; debut += 1000) {
    const { data } = await admin
      .from("photos_archives")
      .select("album, prise_le, legende_site, chemin, chemin_vignette")
      .is("supprimee_le", null)
      .order("id")
      .range(debut, debut + 999);
    lignes.push(...((data ?? []) as LigneArchive[]));
    if (!data || data.length < 1000) break;
  }
  return lignes;
}

const albumContient = (album: string, mots: string[]) => {
  const a = album.toLowerCase();
  return mots.some((m) => a.includes(m.toLowerCase()));
};

/**
 * Toutes les photos d'un festival, année par année, pour la bande à côté
 * de son logo (/notre-histoire/[festival]). Sarah, 15/12/2026 : « afficher
 * toutes les photos de tous les dossiers en aléatoire. Les photos qui sont
 * cochées sont pour mettre derrière l'affiche et l'année, sur la frise ».
 * Le festival se reconnaît au nom de l'album (mots : « Cannes »,
 * « Clermont »…) ; l'ordre est tiré au hasard à chaque affichage.
 */
export async function photosDuFestivalParAnnee(mots: string[]): Promise<Record<number, PhotoAnnee[]>> {
  if (mots.length === 0) return {};
  const lignes = (await toutesLesPhotos()).filter((l) => albumContient(l.album, mots));
  if (lignes.length === 0) return {};
  const chemins = lignes.flatMap((l) => [l.chemin_vignette, l.chemin]);
  const liens = new Map<string, string>();
  for (let i = 0; i < chemins.length; i += 500) {
    for (const [c, lien] of await liensSignes(chemins.slice(i, i + 500))) if (lien) liens.set(c, lien);
  }
  const resultat: Record<number, PhotoAnnee[]> = {};
  for (const l of lignes) {
    const annee = anneeDePhoto(l.album, l.prise_le);
    const vignette = liens.get(l.chemin_vignette);
    const grand = liens.get(l.chemin);
    if (!annee || !vignette || !grand) continue;
    (resultat[annee] ??= []).push({
      vignette,
      grand,
      // La légende écrite par Sarah, et rien d'autre : le nom du dossier
      // ne s'affiche plus (Sarah, 15/12 : « cela répéterait Cannes à
      // chaque fois alors qu'on le sait »).
      alt: l.legende_site ?? "",
      ordre: l.prise_le ? Date.parse(l.prise_le) : 0 });
  }
  for (const liste of Object.values(resultat)) {
    for (let i = liste.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [liste[i], liste[j]] = [liste[j], liste[i]];
    }
  }
  return resultat;
}

/**
 * Le nombre de photos de chaque festival, année par année, pour la mention
 * « N photos » sous les logos de la frise : { cannes: { 2012: 161 } }.
 */
export async function nombrePhotosParFestival(
  festivals: { id: string; motsPhotos: string[] }[],
): Promise<Record<string, Record<number, number>>> {
  const resultat: Record<string, Record<number, number>> = {};
  for (const l of await toutesLesPhotos()) {
    const annee = anneeDePhoto(l.album, l.prise_le);
    if (!annee) continue;
    for (const f of festivals) {
      if (!albumContient(l.album, f.motsPhotos)) continue;
      const parAnnee = (resultat[f.id] ??= {});
      parAnnee[annee] = (parAnnee[annee] ?? 0) + 1;
    }
  }
  return resultat;
}

/** Liens temporaires (1 h) vers les images du bucket (privé). */
export async function liensSignes(chemins: string[]) {
  const admin = createAdminClient();
  if (!admin || chemins.length === 0) return new Map<string, string>();
  const { data } = await admin.storage.from(BUCKET).createSignedUrls(chemins, 60 * 60);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl]));
}
