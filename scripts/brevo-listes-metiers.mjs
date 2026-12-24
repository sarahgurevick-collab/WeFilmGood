// Les listes par métier dans Brevo (16/11/2026, Sarah) : une liste par
// métier, remplie avec les membres de WFG 2, pour que Nicolas envoie ses
// campagnes depuis Brevo (news.wefilmgood.com) à un métier précis.
//
// Les listes de Nicolas (contacts extérieurs à WeFilmGood) ne sont jamais
// touchées : celles-ci sont rangées dans un dossier à part, et leur nom
// commence par « WFG 2 – ».
//
// Lancé chaque nuit (crontab, 3 h 40 UTC) : node scripts/brevo-listes-metiers.mjs
//  - les listes existantes sont réutilisées, les nouveaux membres ajoutés ;
//  - ceux qui n'y ont plus leur place en sont retirés (désinscrit sur
//    WFG 2, métier changé, compte supprimé) : chaque liste est le reflet
//    exact du site ;
//  - mêmes exclusions que les mailings du site (fonction
//    mailing_destinataires) : lecteurs, adresses fictives, désinscrits.
// Depuis le 24/12/2026 : le pays de chaque contact (champ « PAYS ») et, pour
// les producteurs, deux listes en plus, « Français » et « English ».
// Aperçu sans rien écrire : node scripts/brevo-listes-metiers.mjs --apercu
// Garde-fou : si plus d'un cinquième d'une liste devait partir d'un coup,
// rien n'est retiré (une lecture ratée de la base ne vide pas les listes).

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

const DOSSIER = "WFG 2 – Membres du site";
const PREFIXE = "WFG 2 – ";

async function brevo(chemin, options = {}) {
  const r = await fetch(`https://api.brevo.com/v3${chemin}`, {
    ...options,
    headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const texte = await r.text();
  const json = texte ? JSON.parse(texte) : {};
  if (!r.ok) throw Object.assign(new Error(`${chemin} : ${r.status} ${texte.slice(0, 200)}`), { status: r.status });
  return json;
}

async function tout(rpc, params) {
  const lignes = [];
  for (let debut = 0; ; debut += 1000) {
    const { data, error } = await supabase.rpc(rpc, params).order("profile_id").range(debut, debut + 999);
    if (error) throw error;
    lignes.push(...data);
    if (data.length < 1000) return lignes;
  }
}

// Le dossier à part.
const { folders = [] } = await brevo("/contacts/folders?limit=50");
let dossier = folders.find((f) => f.name === DOSSIER);
if (!dossier) dossier = await brevo("/contacts/folders", { method: "POST", body: { name: DOSSIER } });
console.log(`Dossier « ${DOSSIER} » : ${dossier.id}`);

const { lists: existantes = [] } = await brevo(`/contacts/folders/${dossier.id}/lists?limit=50`);

/** Les adresses déjà dans une liste Brevo. */
async function contactsDeLaListe(id) {
  const emails = [];
  for (let debut = 0; ; debut += 500) {
    const { contacts = [] } = await brevo(`/contacts/lists/${id}/contacts?limit=500&offset=${debut}`);
    emails.push(...contacts.map((c) => c.email).filter(Boolean));
    if (contacts.length < 500) return emails;
  }
}

// Le pays et les langues de chaque membre (24/12/2026, Sarah).
async function toutesLesLignes(table, colonnes, cle) {
  const lignes = [];
  for (let debut = 0; ; debut += 1000) {
    const { data, error } = await supabase.from(table).select(colonnes).order(cle).range(debut, debut + 999);
    if (error) throw error;
    lignes.push(...data);
    if (data.length < 1000) return lignes;
  }
}
const profils = await toutesLesLignes("profiles", "id, country, city", "id");
const paysDe = new Map(profils.map((p) => [p.id, p.country]));
const villeDe = new Map(profils.map((p) => [p.id, p.city]));
const languesDe = new Map();
for (const l of await toutesLesLignes("profile_languages", "profile_id, language_code", "profile_id, language_code")) {
  if (!languesDe.has(l.profile_id)) languesDe.set(l.profile_id, new Set());
  languesDe.get(l.profile_id).add(l.language_code);
}
const nomDuPays = new Intl.DisplayNames(["fr"], { type: "region" });
function pays(m) {
  const code = paysDe.get(m.profile_id);
  if (!code) return null;
  try {
    return nomDuPays.of(code) ?? code;
  } catch {
    return code;
  }
}

// Les métiers qui ont en plus deux listes par langue — Sarah, 24/12/2026 :
// « producteurs anglais / producteurs français », pour séparer ses envois.
// La règle, validée par elle le 24/12 :
//  1. le membre a indiqué ses langues : français (seul ou avec l'anglais)
//     → « Français » ; anglais sans français → « English » ;
//  2. sinon son pays décide : pays francophone → « Français », tout autre
//     pays → « English » ;
//  3. ni langue ni pays → « English » (« mets plutôt en anglais »).
// Le Canada est coupé en deux — Sarah, 24/12 : « les Québécois et les
// autres » : ville du Québec → « Français », toute autre ville ou pas de
// ville → « English ». Le site ne connaît pas la province : le Québec est
// reconnu par ses villes (celles que les membres ont écrites, plus les
// grandes villes de la province) ou par « Québec » / « QC » dans la ville.
const VILLES_DU_QUEBEC = [
  "montreal", "quebec", "laval", "gatineau", "longueuil", "sherbrooke", "saguenay", "levis", "trois-rivieres",
  "terrebonne", "brossard", "repentigny", "drummondville", "granby", "blainville", "shawinigan", "rimouski",
  "joliette", "victoriaville", "saint-hyacinthe", "chateauguay", "rouyn-noranda", "mirabel", "boisbriand",
  "chambly", "eastman", "otterburn park", "pont-rouge", "saint-hubert", "saint-cuthbert", "saint-lambert",
  "saint-leonard", "saint-henri", "saint-jerome", "sainte-catherine-de-hatley", "saint-basile-le-grand",
  "saint-jean-sur-richelieu", "stoneham", "verdun", "westmount", "wesmount", "cowansville", "deux-montagnes",
  "knowlton", "l'assomption", "l'epiphanie", "notre-dame-de-l'ile-perrot",
];
function auQuebec(ville) {
  const v = (ville ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\bste\b\.?/g, "sainte")
    .replace(/\bst\b\.?/g, "saint")
    .replace(/saint(e?) /g, "saint$1-")
    .trim();
  if (!v) return false;
  if (/\bqc\b/.test(v)) return true;
  return VILLES_DU_QUEBEC.some((q) => v === q || v.startsWith(q + "-") || v.startsWith(q + ",") || v.includes(" " + q) || v.includes("," + q));
}
const METIERS_PAR_LANGUE = ["producteur"];
const PAYS_FRANCOPHONES = new Set([
  "FR", "BE", "CH", "LU", "MC",
  "DZ", "MA", "TN", "MR",
  "SN", "CI", "CM", "CD", "CG", "BJ", "GA", "TG", "BF", "GN", "ML", "NE", "TD", "CF", "DJ", "BI", "KM", "MG", "MU",
  "HT", "RE", "GP", "MQ", "GF", "YT", "NC", "PF", "PM", "WF", "BL", "MF",
]);
function langueDEnvoi(m) {
  const langues = languesDe.get(m.profile_id);
  if (langues?.has("fr")) return "fr";
  if (langues?.has("en")) return "en";
  const code = paysDe.get(m.profile_id);
  if (!code) return "en";
  if (code === "CA") return auQuebec(villeDe.get(m.profile_id)) ? "fr" : "en";
  return PAYS_FRANCOPHONES.has(code) ? "fr" : "en";
}

// Les noms que ces listes portaient avant que le métier soit renommé sur le
// site (23/12/2026).
const ANCIENS_NOMS = {
  [`${PREFIXE}Auteur BD`]: [`${PREFIXE}Auteur de BD`],
  [`${PREFIXE}Romancier / Écrivain`]: [`${PREFIXE}Romancier`],
  [`${PREFIXE}Dramaturge`]: [`${PREFIXE}Auteur de Théâtre`],
  [`${PREFIXE}Chef déco`]: [`${PREFIXE}Chef décorateur`],
};

const APERCU = process.argv.includes("--apercu");
const bilan = [];

/** Une liste Brevo remise à l'image exacte de ces membres. */
async function synchroniser(nom, membres) {
  if (APERCU) {
    console.log(`${nom} : ${membres.length} membres (aperçu, rien n'est écrit)`);
    return;
  }
  let liste = existantes.find((l) => l.name === nom);
  // Un métier renommé sur le site garde sa liste : elle est renommée, pas
  // refaite à côté de l'ancienne.
  const ancienne = !liste && existantes.find((l) => (ANCIENS_NOMS[nom] ?? []).includes(l.name));
  if (ancienne) {
    await brevo(`/contacts/lists/${ancienne.id}`, { method: "PUT", body: { name: nom } });
    console.log(`« ${ancienne.name} » renommée « ${nom} » (liste ${ancienne.id})`);
    ancienne.name = nom;
    liste = ancienne;
  }
  if (!liste) liste = await brevo("/contacts/lists", { method: "POST", body: { name: nom, folderId: dossier.id } });

  const import_ = await brevo("/contacts/import", {
    method: "POST",
    body: {
      listIds: [liste.id],
      updateExistingContacts: true,
      emptyContactsAttributes: false,
      jsonBody: membres.map((m) => {
        const attributes = {};
        if (m.prenom) attributes.PRENOM = m.prenom;
        const p = pays(m);
        if (p) attributes.PAYS = p;
        return { email: m.email, attributes };
      }),
    },
  });

  // Ceux qui sont dans la liste Brevo mais plus parmi les membres attendus.
  const attendus = new Set(membres.map((m) => m.email.toLowerCase()));
  const enTrop = (await contactsDeLaListe(liste.id)).filter((e) => !attendus.has(e.toLowerCase()));
  let retires = 0;
  if (enTrop.length > attendus.size / 5) {
    console.log(`${nom} : ${enTrop.length} contacts en trop, c'est anormal — rien n'est retiré.`);
  } else {
    for (let i = 0; i < enTrop.length; i += 150) {
      await brevo(`/contacts/lists/${liste.id}/contacts/remove`, {
        method: "POST",
        body: { emails: enTrop.slice(i, i + 150) },
      });
      retires += Math.min(150, enTrop.length - i);
    }
  }

  bilan.push({ liste: nom, id: liste.id, membres: membres.length, retires, import: import_.processId });
  console.log(`${nom} : ${membres.length} membres, ${retires} retirés (liste ${liste.id}, import ${import_.processId})`);
}

// Le champ « PAYS » des contacts, créé s'il manque.
if (!APERCU) {
  const { attributes = [] } = await brevo("/contacts/attributes");
  if (!attributes.some((a) => a.name === "PAYS")) {
    await brevo("/contacts/attributes/normal/PAYS", { method: "POST", body: { type: "text" } });
  }
}

const { data: roles } = await supabase.from("roles").select("slug, label_fr").neq("slug", "lecteur").order("position");
for (const role of roles) {
  const membres = await tout("mailing_destinataires", { p_categories: [], p_metiers: [role.slug], p_langues: [] });
  if (membres.length === 0) continue;
  await synchroniser(`${PREFIXE}${role.label_fr}`, membres);
  if (METIERS_PAR_LANGUE.includes(role.slug)) {
    await synchroniser(`${PREFIXE}${role.label_fr} – Français`, membres.filter((m) => langueDEnvoi(m) === "fr"));
    await synchroniser(`${PREFIXE}${role.label_fr} – English`, membres.filter((m) => langueDEnvoi(m) === "en"));
  }
}
console.log(`${new Date().toISOString()} — ${bilan.length} listes mises à jour.`);
