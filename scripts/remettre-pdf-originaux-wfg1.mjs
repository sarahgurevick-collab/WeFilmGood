// Remet dans le stockage l'ORIGINAL d'un PDF de WFG 1 que l'allégement
// (Ghostscript, ~/imports/compresser-tout.sh) a vidé : pages blanches, plus
// ni texte ni image (Sarah, 22/12/2026 : « le fichier est blanc », scénario
// de L'épouvantail). L'original est resté à côté, en .orig.pdf.
//
// Pour chaque chemin donné (relatif à ~/imports/docs, celui du fichier
// allégé) :
//   1. le fichier rangé dans le stockage est copié dans <dossier de secours> ;
//   2. l'original est chiffré (coffre, src/lib/coffre.ts) et rangé à sa
//      place, puis relu et déchiffré pour vérifier qu'il redonne l'original ;
//   3. l'empreinte et la taille du coffre (coffre_empreintes) deviennent
//      celles de l'original — c'est lui que l'auteur avait déposé.
//
//   node scripts/remettre-pdf-originaux-wfg1.mjs liste.txt <dossier de secours>
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const [liste, SECOURS] = process.argv.slice(2);
if (!liste || !SECOURS) {
  console.error("Il faut la liste des fichiers et un dossier de secours.");
  process.exit(1);
}
const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const CLE = Buffer.from(env.COFFRE_CLE ?? "", "base64");
if (CLE.length !== 32) { console.error("COFFRE_CLE absente ou mal formée."); process.exit(1); }

const RACINE = "/home/wfg/imports/docs";
const MARQUE = Buffer.from("WFGCOFFRE1\n", "latin1");
const chiffrer = (clair) => {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", CLE, iv);
  const corps = Buffer.concat([c.update(clair), c.final()]);
  return Buffer.concat([MARQUE, iv, c.getAuthTag(), corps]);
};
const dechiffrer = (b) => {
  const d = createDecipheriv("aes-256-gcm", CLE, b.subarray(MARQUE.length, MARQUE.length + 12));
  d.setAuthTag(b.subarray(MARQUE.length + 12, MARQUE.length + 28));
  return Buffer.concat([d.update(b.subarray(MARQUE.length + 28)), d.final()]);
};
const sha = (b) => createHash("sha256").update(b).digest("hex");
const lire = async (chemin) => {
  const { data, error } = await supabase.storage.from("scenarios").download(chemin);
  if (error) throw new Error(`lecture : ${error.message}`);
  return Buffer.from(await data.arrayBuffer());
};

let remis = 0, echoues = 0;
for (const relatif of readFileSync(liste, "utf8").split("\n").filter(Boolean)) {
  try {
    const original = readFileSync(join(RACINE, `${relatif}.orig.pdf`));
    if (original.subarray(0, 5).toString("latin1") !== "%PDF-") throw new Error("l'original n'est pas un PDF");
    // Le legacy_id d'un document annexe ne garde pas le sous-dossier docs/.
    const legacy = `docs/${relatif.replace(/\/docs\/([^/]+)$/, "/$1")}`;
    const { data: lignes, error } = await supabase.from("project_files").select("storage_path").eq("legacy_id", legacy);
    if (error) throw error;
    if (lignes.length !== 1) throw new Error(`${lignes.length} ligne(s) pour ${legacy}`);
    const chemin = lignes[0].storage_path;

    const secours = join(SECOURS, chemin);
    if (!existsSync(secours)) {
      mkdirSync(dirname(secours), { recursive: true });
      writeFileSync(secours, await lire(chemin));
    }
    const { error: e1 } = await supabase.storage.from("scenarios").update(chemin, chiffrer(original), { contentType: "application/pdf", upsert: true });
    if (e1) throw new Error(`écriture : ${e1.message}`);
    if (sha(dechiffrer(await lire(chemin))) !== sha(original)) throw new Error("relecture différente de l'original");
    const { error: e2 } = await supabase.from("coffre_empreintes").update({ empreinte: sha(original), taille: original.length }).eq("storage_path", chemin);
    if (e2) throw new Error(`empreinte : ${e2.message}`);
    remis++;
    console.log(`remis  ${relatif}  (${original.length} octets)`);
  } catch (e) {
    echoues++;
    console.error(`ÉCHEC  ${relatif} : ${e.message}`);
  }
}
console.log(`\n${remis} remis, ${echoues} échec(s).`);
process.exit(echoues ? 1 : 0);
