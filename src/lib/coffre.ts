import "server-only";

import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Le coffre des PDF (09/12/2026, Sarah : « Oui, les deux »).
 *
 * Deux choses :
 *  - l'empreinte : un code calculé sur le fichier tel que l'auteur l'a
 *    déposé, gardé avec sa date dans coffre_empreintes (0393) ;
 *  - le chiffrement : le fichier est rendu illisible avant d'être rangé
 *    dans le stockage, et déchiffré par le site au moment de l'ouvrir.
 *
 * La clé (COFFRE_CLE) est sur le serveur, à côté du site. Le chiffrement
 * protège donc d'un disque ou d'une sauvegarde qui partirait ailleurs, pas
 * d'une prise complète du serveur. Sans la clé, les PDF sont perdus : elle
 * est aussi gardée hors du dépôt, et Sarah en a une copie.
 *
 * Un fichier chiffré commence par MARQUE. Un fichier sans cette marque est
 * un PDF en clair (dépôt d'avant le chiffrement, ancien script) : il est
 * rendu tel quel. Les deux se lisent donc de la même façon.
 */
const MARQUE = Buffer.from("WFGCOFFRE1\n", "latin1");
const IV = 12;
const SCEAU = 16;

function cle(): Buffer | null {
  const brute = process.env.COFFRE_CLE;
  if (!brute) return null;
  const octets = Buffer.from(brute, "base64");
  return octets.length === 32 ? octets : null;
}

/** Vrai si le chiffrement est en service (la clé est posée). */
export function coffreOuvert(): boolean {
  return cle() !== null;
}

/** L'empreinte du fichier en clair (SHA-256, 64 signes). */
export function empreinte(clair: Buffer): string {
  return createHash("sha256").update(clair).digest("hex");
}

export function estChiffre(contenu: Buffer): boolean {
  return contenu.length > MARQUE.length + IV + SCEAU && contenu.subarray(0, MARQUE.length).equals(MARQUE);
}

/** Chiffre un fichier (AES-256-GCM). Sans clé, le rend tel quel. */
export function chiffrer(clair: Buffer): Buffer {
  const k = cle();
  if (!k || estChiffre(clair)) return clair;
  const iv = randomBytes(IV);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const corps = Buffer.concat([c.update(clair), c.final()]);
  return Buffer.concat([MARQUE, iv, c.getAuthTag(), corps]);
}

/**
 * Déchiffre un fichier. Un fichier en clair est rendu tel quel. Renvoie
 * null si le fichier est chiffré mais ne s'ouvre pas (clé absente ou
 * fichier abîmé).
 */
export function dechiffrer(contenu: Buffer): Buffer | null {
  if (!estChiffre(contenu)) return contenu;
  const k = cle();
  if (!k) return null;
  try {
    const iv = contenu.subarray(MARQUE.length, MARQUE.length + IV);
    const sceau = contenu.subarray(MARQUE.length + IV, MARQUE.length + IV + SCEAU);
    const d = createDecipheriv("aes-256-gcm", k, iv);
    d.setAuthTag(sceau);
    return Buffer.concat([d.update(contenu.subarray(MARQUE.length + IV + SCEAU)), d.final()]);
  } catch {
    return null;
  }
}

// ── Les liens vers un PDF ────────────────────────────────────────────
//
// Avant, la page donnait un lien signé du stockage, bon une heure. Le
// stockage ne sait pas déchiffrer : le lien passe maintenant par le site
// (/api/pdf), qui déchiffre. Il garde la même règle — la page décide qui
// reçoit le lien, et le lien est bon une heure — grâce à une signature que
// seul le serveur sait faire.

function cleDesLiens(): Buffer | null {
  const k = cle();
  return k ? createHmac("sha256", k).update("liens des PDF").digest() : null;
}

function signer(chemin: string, fin: number, nom: string): string | null {
  const k = cleDesLiens();
  return k ? createHmac("sha256", k).update(`${chemin}\n${fin}\n${nom}`).digest("base64url") : null;
}

/**
 * L'adresse qui ouvre un PDF pendant une heure. Avec `telecharger`, le
 * navigateur enregistre le fichier sous ce nom au lieu de l'afficher.
 * Renvoie null tant que le coffre n'a pas sa clé.
 */
export function lienPdf(chemin: string, options?: { telecharger?: string }): string | null {
  const fin = Math.floor(Date.now() / 1000) + 60 * 60;
  const nom = options?.telecharger ?? "";
  const s = signer(chemin, fin, nom);
  if (!s) return null;
  const p = new URLSearchParams({ c: chemin, f: String(fin), s });
  if (nom) p.set("n", nom);
  return `/api/pdf?${p.toString()}`;
}

/**
 * Le lien qui remplace un lien signé du stockage : si le stockage a bien
 * voulu signer (la personne a le droit), on donne le lien du site ; sinon
 * rien. Tant que le coffre n'a pas sa clé, le lien du stockage est gardé.
 */
export function lienPdfAuLieuDe(
  signe: string | null | undefined,
  chemin: string,
  options?: { telecharger?: string },
): string | null {
  if (!signe) return null;
  return lienPdf(chemin, options) ?? signe;
}

/** Vérifie un lien de /api/pdf. Renvoie le chemin et le nom, ou null. */
export function lireLienPdf(params: URLSearchParams): { chemin: string; nom: string } | null {
  const chemin = params.get("c");
  const fin = Number(params.get("f"));
  const recu = params.get("s");
  const nom = params.get("n") ?? "";
  if (!chemin || !recu || !Number.isFinite(fin) || fin < Date.now() / 1000) return null;
  const attendu = signer(chemin, fin, nom);
  if (!attendu) return null;
  const a = Buffer.from(attendu);
  const b = Buffer.from(recu);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { chemin, nom };
}
