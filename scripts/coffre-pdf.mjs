// Le coffre des PDF (09/12/2026, Sarah : « Oui, les deux ») — rattrapage des
// fichiers déjà rangés dans « scenarios » (scénarios et documents joints).
//
// Pour chaque fichier :
//   1. son empreinte (SHA-256 du fichier en clair) est posée dans
//      coffre_empreintes (0393), avec la date de dépôt notée par le site ;
//   2. avec --chiffrer : le fichier en clair est d'abord copié dans
//      <dossier de secours>, puis remplacé dans le stockage par sa version
//      chiffrée, relue et déchiffrée aussitôt pour vérifier qu'elle redonne
//      exactement le même fichier. Si la vérification échoue, le fichier en
//      clair est remis.
//
// Le format et la clé sont ceux de src/lib/coffre.ts (COFFRE_CLE dans
// .env.local). Le script se relance sans risque : un fichier déjà chiffré
// est laissé, une empreinte déjà posée n'est pas doublée.
//
//   docker exec supabase-db psql -U postgres -Atc "select name || E'\t' || coalesce(metadata->>'mimetype','application/pdf') from storage.objects where bucket_id='scenarios' order by name" > liste.tsv
//   node scripts/coffre-pdf.mjs liste.tsv                          (aperçu : compte seulement)
//   node scripts/coffre-pdf.mjs liste.tsv --empreintes             (pose les empreintes)
//   node scripts/coffre-pdf.mjs liste.tsv --empreintes --chiffrer <dossier de secours> [--limite 20]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const liste = args[0];
const EMPREINTES = args.includes("--empreintes");
const iC = args.indexOf("--chiffrer");
const SECOURS = iC >= 0 ? args[iC + 1] : null;
const iL = args.indexOf("--limite");
const LIMITE = iL >= 0 ? Number(args[iL + 1]) : Infinity;
if (!liste || (iC >= 0 && (!SECOURS || SECOURS.startsWith("--")))) {
  console.error("Il faut la liste des fichiers, et un dossier de secours après --chiffrer.");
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
if (SECOURS && CLE.length !== 32) { console.error("COFFRE_CLE absente ou mal formée."); process.exit(1); }

const MARQUE = Buffer.from("WFGCOFFRE1\n", "latin1");
const estChiffre = (b) => b.length > MARQUE.length + 28 && b.subarray(0, MARQUE.length).equals(MARQUE);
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
const ecrire = async (chemin, contenu, type) => {
  const { error } = await supabase.storage.from("scenarios").update(chemin, contenu, { contentType: type, upsert: true });
  if (error) throw new Error(`écriture : ${error.message}`);
};

const fichiers = readFileSync(liste, "utf8").split("\n").filter(Boolean).map((l) => {
  const [chemin, type] = l.split("\t");
  return { chemin, type: type || "application/pdf" };
});

const compte = { vus: 0, empreintes: 0, chiffres: 0, dejaChiffres: 0, sansLigne: 0, erreurs: 0 };

async function traiter({ chemin, type }) {
  compte.vus++;
  const range = await lire(chemin);
  const dejaChiffre = estChiffre(range);
  const clair = dejaChiffre ? dechiffrer(range) : range;
  if (dejaChiffre) compte.dejaChiffres++;
  const empreinte = sha(clair);

  if (EMPREINTES) {
    const { data: ligne } = await supabase
      .from("project_files")
      .select("project_id, kind, original_name, uploaded_at, project:projects(owner_id, title)")
      .eq("storage_path", chemin)
      .maybeSingle();
    if (!ligne) compte.sansLigne++;
    else {
      const { error } = await supabase.from("coffre_empreintes").upsert(
        {
          project_id: ligne.project_id,
          owner_id: ligne.project?.owner_id ?? null,
          titre: ligne.project?.title ?? null,
          kind: ligne.kind,
          storage_path: chemin,
          original_name: ligne.original_name,
          taille: clair.length,
          empreinte,
          depose_le: ligne.uploaded_at,
        },
        { onConflict: "storage_path,empreinte", ignoreDuplicates: true },
      );
      if (error) throw new Error(`empreinte : ${error.message}`);
      compte.empreintes++;
    }
  }

  if (SECOURS && !dejaChiffre) {
    const copie = join(SECOURS, chemin);
    mkdirSync(dirname(copie), { recursive: true });
    if (!existsSync(copie)) writeFileSync(copie, clair, { mode: 0o600 });
    if (sha(readFileSync(copie)) !== empreinte) throw new Error("la copie de secours ne correspond pas, fichier laissé en clair");
    await ecrire(chemin, chiffrer(clair), type);
    let bon = false;
    try {
      const relu = await lire(chemin);
      bon = estChiffre(relu) && sha(dechiffrer(relu)) === empreinte;
    } catch { /* traité juste dessous */ }
    if (!bon) {
      await ecrire(chemin, clair, type);
      throw new Error("la version chiffrée ne se relit pas, fichier en clair remis");
    }
    compte.chiffres++;
  }
}

const file = fichiers.slice(0, LIMITE);
let rang = 0;
async function ouvrier() {
  while (rang < file.length) {
    const f = file[rang++];
    try { await traiter(f); } catch (e) { compte.erreurs++; console.log(`! ${f.chemin} : ${e.message}`); }
    if (compte.vus % 500 === 0) console.log(`… ${compte.vus} / ${file.length}`, JSON.stringify(compte));
  }
}
await Promise.all(Array.from({ length: 4 }, ouvrier));
console.log(`Terminé : ${file.length} fichier(s).`, JSON.stringify(compte));
