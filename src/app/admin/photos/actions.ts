"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { estAdmin } from "@/lib/photos-archives";

/** Coche ou décoche une photo : cochée = peut aller en ligne sur le site. */
export async function cocherPhoto(id: string, enLigne: boolean) {
  if (!(await estAdmin())) return { ok: false };
  const a = createAdminClient();
  if (!a) return { ok: false };
  const { error } = await a
    .from("photos_archives")
    .update({ en_ligne: enLigne, coche_le: enLigne ? new Date().toISOString() : null })
    .eq("id", id);
  return { ok: !error };
}

/** Supprime une photo (15/12/2026, Sarah) : elle disparaît de la page et
    sort du site. Le fichier reste dans le bucket : on peut la rendre. */
export async function supprimerPhoto(id: string) {
  if (!(await estAdmin())) return { ok: false };
  const a = createAdminClient();
  if (!a) return { ok: false };
  const { error } = await a
    .from("photos_archives")
    .update({ supprimee_le: new Date().toISOString(), en_ligne: false, coche_le: null })
    .eq("id", id);
  return { ok: !error };
}

/**
 * Renomme un dossier (15/12/2026, Sarah : « c'est lui qui s'affiche ») :
 * toutes ses photos prennent le nouveau nom, qui sert de légende sur le
 * site et dit à quel festival et à quelle année elles vont. Le nom de
 * Facebook est gardé dans album_origine. Un nom déjà pris par un autre
 * dossier de la même page réunit les deux.
 */
export async function renommerAlbum(source: string, ancien: string, nouveau: string) {
  if (!(await estAdmin())) return { ok: false };
  const a = createAdminClient();
  const nom = nouveau.replace(/\s+/g, " ").trim().slice(0, 200);
  if (!a || !nom || !ancien || (source !== "mds" && source !== "wefilmgood")) return { ok: false };
  if (nom === ancien) return { ok: true, cle: `${source}|${nom}` };
  // Le nom d'origine, pour les photos qui n'ont encore jamais été renommées.
  const garde = await a
    .from("photos_archives")
    .update({ album_origine: ancien })
    .eq("source", source)
    .eq("album", ancien)
    .is("album_origine", null);
  if (garde.error) return { ok: false };
  const { error } = await a.from("photos_archives").update({ album: nom }).eq("source", source).eq("album", ancien);
  return { ok: !error, cle: `${source}|${nom}` };
}

/** La légende d'une photo (15/12/2026, Sarah) : sur le site, elle remplace
    le nom du dossier sous la photo. Vide = le nom du dossier revient. */
export async function legenderPhoto(id: string, texte: string) {
  if (!(await estAdmin())) return { ok: false };
  const a = createAdminClient();
  if (!a) return { ok: false };
  const legende = texte.replace(/\s+/g, " ").trim().slice(0, 1000);
  const { error } = await a.from("photos_archives").update({ legende_site: legende || null }).eq("id", id);
  return { ok: !error };
}

/** Déplace une photo dans un autre dossier de la même page Facebook, qui
    est créé s'il n'existe pas (15/12/2026, Sarah). Le dossier d'origine de
    Facebook est gardé dans album_origine. */
export async function deplacerPhoto(id: string, dossier: string) {
  if (!(await estAdmin())) return { ok: false };
  const a = createAdminClient();
  const nom = dossier.replace(/\s+/g, " ").trim().slice(0, 200);
  if (!a || !nom) return { ok: false };
  const { data } = await a.from("photos_archives").select("album, album_origine").eq("id", id).maybeSingle();
  if (!data) return { ok: false };
  if (data.album === nom) return { ok: true };
  const { error } = await a
    .from("photos_archives")
    .update({ album: nom, album_origine: data.album_origine ?? data.album })
    .eq("id", id);
  return { ok: !error };
}
