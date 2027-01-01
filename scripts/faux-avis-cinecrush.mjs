// Faux CinéFans et faux avis en latin sous un faux projet du CinéCrush, pour
// montrer la page « en conditions presque réelles » avant le lancement
// (Sarah, 01/01/2027 : « tu rédiges des avis en latin avec de faux profils »,
// « comme cela aucun doute »). Aucun vrai membre n'est utilisé.
//
//   node scripts/faux-avis-cinecrush.mjs <id de la ligne cinecrush>
//   node scripts/faux-avis-cinecrush.mjs --retirer     supprime faux comptes et avis
//
// Les faux comptes portent le nom de famille « Essai », une adresse fictive
// (aucun email n'y part) et imported_from = "essai_cinecrush".
// À RETIRER avant l'ouverture au public (février 2027).

import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const ORIGINE = "essai_cinecrush";
// [prénom, avis, pouces reçus, il y a combien d'heures]
const AVIS = [
  ["Camille", "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed non risus. Suspendisse lectus tortor, dignissim sit amet, adipiscing nec, ultricies sed, dolor.", 5, 50],
  ["Léo", "Cras elementum ultrices diam. Maecenas ligula massa, varius a, semper congue, euismod non, mi.", 3, 44],
  ["Inès", "Proin porttitor, orci nec nonummy molestie, enim est eleifend mi, non fermentum diam nisl sit amet erat. Duis semper. Duis arcu massa, scelerisque vitae, consequat in, pretium a, enim. Pellentesque congue.", 4, 37],
  ["Hugo", "Ut in risus volutpat libero pharetra tempor.", 0, 30],
  ["Jade", "Cras vestibulum bibendum augue. Praesent egestas leo in pede. Praesent blandit odio eu enim. Pellentesque sed dui ut augue blandit sodales.", 2, 21],
  ["Noé", "Vestibulum ante ipsum primis in faucibus orci luctus et ultrices posuere cubilia curae. Aliquam nibh. Mauris ac mauris sed pede pellentesque fermentum.", 1, 12],
  ["Lina", "Maecenas adipiscing ante non diam sodales hendrerit. Ut velit mauris, egestas sed, gravida nec, ornare ut, mi.", 1, 6],
  ["Sacha", "Aenean ut orci vel massa suscipit pulvinar. Nulla sollicitudin. Fusce varius, ligula non tempus aliquam, nunc turpis ullamcorper nibh, in tempus sapien eros vitae ligula.", 0, 2],
];
// [qui répond, à l'avis de qui, réponse, il y a combien d'heures]
const REPONSES = [
  ["Jade", "Camille", "Pellentesque rhoncus nunc et augue. Integer id felis.", 40],
  ["Hugo", "Inès", "Curabitur aliquet pellentesque diam. Integer quis metus vitae elit lobortis egestas.", 28],
];

async function fauxComptes() {
  const trouves = [];
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    trouves.push(...data.users.filter((u) => u.user_metadata?.imported_from === ORIGINE));
    if (data.users.length < 1000) return trouves;
  }
}

if (process.argv[2] === "--retirer") {
  for (const u of await fauxComptes()) {
    const { error } = await supabase.auth.admin.deleteUser(u.id);
    console.log(error ? `échec ${u.user_metadata.first_name}: ${error.message}` : `retiré ${u.user_metadata.first_name}`);
  }
  process.exit(0);
}

const cinecrushId = process.argv[2];
if (!cinecrushId) throw new Error("Donne l'id de la ligne cinecrush.");
const { data: ligne } = await supabase.from("cinecrush").select("id, semaine").eq("id", cinecrushId).maybeSingle();
if (!ligne) throw new Error("Ligne cinecrush introuvable.");

const deja = new Map((await fauxComptes()).map((u) => [u.user_metadata.first_name, u.id]));
const idDe = new Map();
for (const [prenom] of AVIS) {
  let id = deja.get(prenom);
  if (!id) {
    id = randomUUID();
    const { error } = await supabase.auth.admin.createUser({
      id,
      email: `${id}@sans-adresse.invalid`,
      email_confirm: true,
      user_metadata: { imported_from: ORIGINE, first_name: prenom, last_name: "Essai", category: "cinephile" },
    });
    if (error) throw error;
    console.log(`compte créé : ${prenom}`);
  }
  idDe.set(prenom, id);
}

const ilYA = (heures) => new Date(Date.now() - heures * 3600 * 1000).toISOString();
const avisDe = new Map();
for (const [prenom, contenu, , heures] of AVIS) {
  const { data, error } = await supabase
    .from("cinecrush_commentaires")
    .insert({ cinecrush_id: cinecrushId, auteur_id: idDe.get(prenom), contenu, cree_le: ilYA(heures) })
    .select("id")
    .single();
  if (error) throw error;
  avisDe.set(prenom, data.id);
}
for (const [qui, aQui, contenu, heures] of REPONSES) {
  const { error } = await supabase.from("cinecrush_commentaires").insert({
    cinecrush_id: cinecrushId,
    auteur_id: idDe.get(qui),
    parent_id: avisDe.get(aQui),
    contenu,
    cree_le: ilYA(heures),
  });
  if (error) throw error;
}
const prenoms = AVIS.map((a) => a[0]);
for (const [prenom, , pouces] of AVIS) {
  const votants = prenoms.filter((p) => p !== prenom).slice(0, pouces);
  if (votants.length === 0) continue;
  const { error } = await supabase
    .from("cinecrush_pouces")
    .insert(votants.map((p) => ({ commentaire_id: avisDe.get(prenom), profile_id: idDe.get(p) })));
  if (error) throw error;
}
console.log(`${AVIS.length} avis, ${REPONSES.length} réponses posés sous la semaine du ${ligne.semaine}.`);
