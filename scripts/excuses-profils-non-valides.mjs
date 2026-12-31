// Le message d'excuse aux professionnels de WFG 1 jamais validés (Sarah,
// 30/12/2026).
//
// Sur WFG 1, l'email qui annonçait un profil à valider n'arrivait pas
// toujours, et la plateforme ne montrait pas toujours ces profils : 686
// producteurs, réalisateurs, comédiens, compositeurs… sont restés sans
// réponse, puis ont été classés CinéFan à la bascule (0147). Sarah : « Ces
// gens ont tous été laissés de côté ». Chaque profil est validé dans son
// métier de WFG 1 (comme le bouton de /admin/producteurs-non-valides), puis
// reçoit le message. Texte arrêté avec Sarah le 30/12.
//
// Pour l'instant les francophones seulement (« Ok pour les 601 français pour
// l'instant ») : langue française choisie sur WFG 1 et pays francophone ou
// inconnu. Les désinscrits sont validés mais ne reçoivent rien.
//
//   node scripts/excuses-profils-non-valides.mjs --liste
//   node scripts/excuses-profils-non-valides.mjs --essai adresse@exemple.fr
//       un exemple à cette adresse ; personne n'est validé, le lien est
//       celui du compte de cette adresse
//   node scripts/excuses-profils-non-valides.mjs --envoyer [--max 50] [--retrouves]  (--retrouves : seulement ceux retrouvés sur internet dans leur métier)
//       valide puis écrit ; chaque email parti est noté dans le journal,
//       personne ne le reçoit deux fois
//
// Le journal contient des adresses : il reste hors du dépôt (~/imports).

import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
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

const SITE = "https://www.wefilmgood.com";
const DOSSIER = `${homedir()}/imports/excuses-non-valides`;
const JOURNAL = `${DOSSIER}/envoyes.tsv`;

// Les pays où l'on écrit en français (la liste des listes Brevo, 24/12 ; Canada ajouté le 31/12
// pour les Québécois inscrits en français).
const PAYS_FRANCOPHONES = [
  "FR", "BE", "CH", "LU", "MC", "CA", "DZ", "MA", "TN", "MR",
  "SN", "CI", "CM", "CD", "CG", "BJ", "GA", "TG", "BF", "GN", "ML", "NE", "TD", "CF", "DJ", "BI", "KM", "MG", "MU",
  "HT", "RE", "GP", "MQ", "GF", "YT", "NC", "PF", "PM", "WF", "BL", "MF",
];

// Le métier de WFG 1 : celui de WFG 2 et le mot de la première phrase.
const METIERS = {
  producer: ["producteur", "producteur"],
  director: ["realisateur", "réalisateur"],
  actor: ["comedien", "comédien"],
  composer: ["compositeur", "compositeur"],
  editor: ["monteur", "monteur"],
  photodirector: ["directeur_photo", "directeur photo"],
  animator2d3d: ["animateur_2d_3d", "animateur 2D/3D"],
  soundengineer: ["sound_designer", "sound designer"],
};

// Inscriptions fantaisistes, écartées (30/12) : ni validées ni contactées.
// Le même message en anglais (31/12) : pour ceux qui avaient choisi l'anglais
// sur WFG 1 ou qui vivent hors d'un pays francophone (option --anglais).
const METIERS_EN = {
  producer: "a producer", director: "a director", actor: "an actor", composer: "a composer", editor: "an editor",
  photodirector: "a director of photography", animator2d3d: "a 2D/3D animator", soundengineer: "a sound designer",
};
const ANGLAIS = process.argv.includes("--anglais");
// Ceux qu'on n'a retrouvés nulle part sur internet (31/12, texte de Sarah) : ils
// restent CinéFans, ne sont PAS validés, et sont invités à répondre s'ils sont du métier.
const CINEFAN = process.argv.includes("--cinefan");

const FANTAISISTES = ["ab bc", "vcvc ffff", "billy billy", "aan deje", "stanlili ironhackers", "universite de paris"];

const args = process.argv.slice(2);
const option = (nom) => (args.includes(nom) ? (args[args.indexOf(nom) + 1] ?? "") : null);
const sql = (requete) =>
  execFileSync("docker", ["exec", "supabase-db", "psql", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1", "-c", requete], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });

function echapper(texte) {
  return texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Les profils encore CinéFan à qui écrire en français (lecture seule). */
function destinataires() {
  return JSON.parse(
    sql(`
    select coalesce(json_agg(t order by t.email), '[]') from (
      select p.id, u.email, a.role as metier, nullif(trim(p.first_name), '') as prenom,
             exists (select 1 from public.mailing_desinscriptions d where d.profile_id = p.id) as desinscrit
        from public.profiles p
        join wfg1.accounts a on a.user_id = p.legacy_user_id
        join auth.users u on u.id = p.id
        left join wfg1.user_status s on s.user_id = a.user_id
       where p.category::text = 'cinephile'
         and a.role in (${Object.keys(METIERS).map((m) => `'${m}'`).join(", ")})
         and ${ANGLAIS ? "not" : ""} (coalesce(s.language, 'fr') = 'fr'
         and (p.country is null or p.country in (${PAYS_FRANCOPHONES.map((c) => `'${c}'`).join(", ")})))
         and u.email not like '%@sans-adresse.invalid'
         and lower(trim(regexp_replace(p.full_name, '\\s+', ' ', 'g'))) <> all (array[${FANTAISISTES.map((n) => `'${n}'`).join(", ")}])
         and coalesce(lower(trim(p.societe)), '') <> 'fake'
         ${args.includes("--retrouves") ? "and exists (select 1 from public.professionnels_traces_web t where t.profile_id = p.id and t.sure)" : ""}
         ${CINEFAN ? "and not exists (select 1 from public.professionnels_traces_web t where t.profile_id = p.id)" : ""}
         ${args.includes("--a-regarder") ? "and exists (select 1 from public.professionnels_traces_web t where t.profile_id = p.id and not t.sure)" : ""}
    ) t`),
  );
}

/** Le geste du bouton de l'onglet d'admin (0519), sans passer par le site. */
function valider(d) {
  const [role] = METIERS[d.metier];
  const categorie = d.metier === "producer" ? "producteur" : "talent";
  sql(`
    begin;
    update public.profiles set category = '${categorie}'::public.profile_category, validation_status = 'validee'
     where id = '${d.id}' and category::text = 'cinephile';
    insert into public.profile_roles (profile_id, role_slug) values ('${d.id}', '${role}') on conflict do nothing;
    commit;`);
}

function composer(d, lien, adresse) {
  if (CINEFAN && ANGLAIS) return `
    <div style="font-family: Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 520px; font-size: 15px; line-height: 1.5;">
      <p>${d.prenom ? `Hello ${echapper(d.prenom)},` : "Hello,"}</p>
      <p>With the launch of the new version of WeFilmGood for our 10th anniversary, we noticed that a technical bug on the old platform had blocked a number of registrations. Your application could therefore not be processed, and we are truly sorry!<br>Good news: this has now been fixed and your account is officially activated.</p>
      <p>You are now one of the CinéFans: those who will soon discover a new film project every week and vote for their CinéCrush (the projects you would love to see on screen).</p>
      <p>And if cinema is your profession, simply reply to this message with a link to your work (website, IMDb page, showreel…): we will approve your professional profile.</p>
      <p>In the meantime, take a couple of minutes to personalise your profile (a photo and your CinéVibe) so that the community can get to know you:</p>
      <p style="margin: 28px 0;">
        <a href="${lien}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 6px; text-decoration: none; font-weight: 600;">Complete my profile</a>
      </p>
      <p>(This link is valid for 24 hours. After that, you can sign in directly at <a href="${SITE}/connexion" style="color: #DA2C25;">wefilmgood.com</a> with your address: <strong>${echapper(adresse)}</strong>.)</p>
      <p>See you soon on WeFilmGood, and happy holidays!<br>The Maison des Scénaristes team</p>
      <p style="margin-top: 28px;"><a href="${SITE}"><img src="${SITE}/label-wfg.png" alt="WeFilmGood" width="110" style="display: block; width: 110px; height: auto; border: 0;"></a></p>
    </div>`;
  if (CINEFAN) return `
    <div style="font-family: Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 520px; font-size: 15px; line-height: 1.5;">
      <p>${d.prenom ? `Bonjour ${echapper(d.prenom)},` : "Bonjour,"}</p>
      <p>Avec le lancement de la nouvelle version de WeFilmGood pour nos 10 ans, nous avons remarqué qu'un bug technique sur l'ancienne plateforme avait bloqué plusieurs inscriptions. Ton dossier n'avait donc pas pu être traité, et nous en sommes sincèrement désolés !<br>Bonne nouvelle : c'est désormais réparé et ton compte est officiellement activé.</p>
      <p>Tu fais dès maintenant partie des CinéFans : ceux qui découvriront bientôt, chaque semaine, un nouveau projet de film et voteront pour leur CinéCrush (les projets que tu aimerais voir portés à l'écran).</p>
      <p>Et si le cinéma est ton métier, réponds simplement à ce message avec un lien vers ton travail (site, fiche IMDb, bande démo…) : nous validerons ton profil professionnel.</p>
      <p>En attendant, prends deux petites minutes pour personnaliser ton profil (une photo et ton CinéVibe) afin que la communauté puisse te découvrir :</p>
      <p style="margin: 28px 0;">
        <a href="${lien}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 6px; text-decoration: none; font-weight: 600;">Compléter mon profil</a>
      </p>
      <p>(Ce lien est valable 24 h. Passé ce délai, tu peux te connecter directement sur <a href="${SITE}/connexion" style="color: #DA2C25;">wefilmgood.com</a> avec ton adresse : <strong>${echapper(adresse)}</strong>).</p>
      <p>À très vite sur WeFilmGood et joyeuses fêtes de fin d'année !<br>L'équipe de la Maison des Scénaristes</p>
      <p style="margin-top: 28px;"><a href="${SITE}"><img src="${SITE}/label-wfg.png" alt="WeFilmGood" width="110" style="display: block; width: 110px; height: auto; border: 0;"></a></p>
    </div>`;
  if (ANGLAIS) return `
    <div style="font-family: Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 520px; font-size: 15px; line-height: 1.5;">
      <p>${d.prenom ? `Hello ${echapper(d.prenom)},` : "Hello,"}</p>
      <p>With the new version of WeFilmGood, we noticed that a number of profiles had gone undetected. Your registration as ${METIERS_EN[d.metier]} was therefore never taken into account. It was not a rejection: on the old platform, some requests never reached us, and yours was one of them. We are truly sorry.</p>
      <p>This has now been fixed: your profile is approved.</p>
      <p>In the meantime, WeFilmGood has changed a lot. The platform is celebrating its 10th anniversary with a new version, and we would be delighted to see you there.</p>
      <p>So that other members can find you, please take a few minutes to complete your profile: a photo, your bio and your CinéVibe.</p>
      <p style="margin: 28px 0;">
        <a href="${lien}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 6px; text-decoration: none; font-weight: 600;">Complete my profile</a>
      </p>
      <p>This link is valid for 24 hours. After that, sign in at <a href="${SITE}/connexion" style="color: #DA2C25;">wefilmgood.com</a> with this address: <strong>${echapper(adresse)}</strong>.</p>
      <p>See you soon on WeFilmGood, and happy holidays!<br>Sarah<br>La Maison des Scénaristes / WeFilmGood</p>
      <p style="margin-top: 28px;"><a href="${SITE}"><img src="${SITE}/label-wfg.png" alt="WeFilmGood" width="110" style="display: block; width: 110px; height: auto; border: 0;"></a></p>
    </div>`;
  const metier = METIERS[d.metier][1];
  return `
    <div style="font-family: Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 520px; font-size: 15px; line-height: 1.5;">
      <p>${d.prenom ? `Bonjour ${echapper(d.prenom)},` : "Bonjour,"}</p>
      <p>Avec la nouvelle version de WeFilmGood, on a remarqué que plusieurs profils n'ont pas été détectés. Ton inscription comme ${metier} n'a donc pas été prise en compte. Ce n'était pas un refus : sur l'ancienne plateforme, certaines demandes ne nous parvenaient pas, et la tienne en faisait partie. Nous en sommes sincèrement désolés.</p>
      <p>C'est réparé : ton profil est aujourd'hui validé.</p>
      <p>Entre-temps, WeFilmGood a beaucoup changé. La plateforme fête ses 10 ans avec une nouvelle version, et nous serions heureux de t'y retrouver.</p>
      <p>Pour que les autres membres te trouvent, prends quelques minutes pour bien remplir ton profil : une photo, ta bio et ton CinéVibe.</p>
      <p style="margin: 28px 0;">
        <a href="${lien}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 6px; text-decoration: none; font-weight: 600;">Compléter mon profil</a>
      </p>
      <p>Ce lien est valable 24 h. Passé ce délai, connecte-toi sur <a href="${SITE}/connexion" style="color: #DA2C25;">wefilmgood.com</a> avec cette adresse : <strong>${echapper(adresse)}</strong>.</p>
      <p>À très vite sur WeFilmGood et joyeuses fêtes de fin d'année !<br>Sarah<br>La Maison des Scénaristes / WeFilmGood</p>
      <p style="margin-top: 28px;"><a href="${SITE}"><img src="${SITE}/label-wfg.png" alt="WeFilmGood" width="110" style="display: block; width: 110px; height: auto; border: 0;"></a></p>
    </div>`;
}

const OBJET = CINEFAN
  ? ANGLAIS ? "Your WeFilmGood profile is activated! 🎬" : "Ton profil WeFilmGood est activé ! 🎬"
  : ANGLAIS
  ? "Your WeFilmGood profile is now approved — with our apologies"
  : "Ton profil WeFilmGood est enfin validé — avec nos excuses";

/** Le lien magique du compte de cette adresse (le compte doit exister). */
async function lienPour(email) {
  const { data, error } = await supabase.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data?.properties?.hashed_token) throw new Error(error?.message ?? "pas de lien");
  const u = data.user;
  // Ne jamais créer de compte au passage (même garde que le site).
  if (!u.last_sign_in_at && Date.now() - new Date(u.created_at).getTime() < 15_000) {
    await supabase.auth.admin.deleteUser(u.id);
    throw new Error("aucun compte à cette adresse");
  }
  const params = new URLSearchParams({ token_hash: data.properties.hashed_token, type: "magiclink", next: "/profil" });
  return `${SITE}/auth/confirm?${params.toString()}`;
}

async function envoyer(a, sujet, html) {
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { email: env.BREVO_SENDER_EMAIL, name: env.BREVO_SENDER_NAME || "WeFilmGood" },
      to: [{ email: a }],
      replyTo: env.ADMIN_REPLY_TO ? { email: env.ADMIN_REPLY_TO, name: "WeFilmGood" } : undefined,
      subject: sujet,
      htmlContent: html,
      tags: ["excuses-non-valides-wfg1"],
    }),
  });
  if (!r.ok) throw new Error(`Brevo ${r.status} : ${(await r.text()).slice(0, 200)}`);
}

const tous = destinataires();
const dejaPartis = new Set(
  existsSync(JOURNAL)
    ? readFileSync(JOURNAL, "utf8").split("\n").filter(Boolean).map((l) => l.split("\t")[1])
    : [],
);
const aEcrire = tous.filter((d) => !d.desinscrit && !dejaPartis.has(d.id));

if (args.includes("--liste")) {
  const par = {};
  for (const d of tous) par[d.metier] = (par[d.metier] ?? 0) + 1;
  console.log(JSON.stringify(par));
  console.log(`${tous.length} profils à valider, dont ${tous.filter((d) => d.desinscrit).length} désinscrits (validés sans email) ; ${aEcrire.length} emails à envoyer, ${tous.filter((d) => !d.prenom).length} sans prénom.`);
} else if (option("--essai")) {
  const adresse = option("--essai");
  const d = tous.find((x) => x.prenom && x.metier === (option("--metier") || "producer"));
  await envoyer(adresse, `[Essai] ${OBJET}`, composer(d, await lienPour(adresse), adresse));
  console.log(`Essai envoyé (métier : ${METIERS[d.metier][1]}).`);
} else if (option("--renvoyer")) {
  // Un profil déjà validé dont l'adresse a été corrigée : le message repart vers l'adresse actuelle.
  const d = JSON.parse(
    sql(`select json_build_object('id', p.id, 'email', u.email, 'metier', a.role, 'prenom', nullif(trim(p.first_name), ''))
           from public.profiles p join auth.users u on u.id = p.id join wfg1.accounts a on a.user_id = p.legacy_user_id
          where p.id = '${option("--renvoyer").replace(/[^0-9a-f-]/g, "")}'`),
  );
  await envoyer(d.email, OBJET, composer(d, await lienPour(d.email), d.email));
  console.log(`Message renvoyé à ${d.email} (métier : ${METIERS[d.metier][1]}).`);
} else if (args.includes("--envoyer")) {
  const max = Number(option("--max")) || tous.length;
  mkdirSync(DOSSIER, { recursive: true });
  let partis = 0;
  let valides = 0;
  for (const d of tous.slice(0, max)) {
    try {
      if (!CINEFAN) {
        valider(d);
        valides++;
      }
      if (d.desinscrit || dejaPartis.has(d.id)) continue;
      await envoyer(d.email, OBJET, composer(d, await lienPour(d.email), d.email));
      appendFileSync(JOURNAL, `${new Date().toISOString()}\t${d.id}\t${d.email}\n`);
      partis++;
    } catch (e) {
      console.error(`ÉCHEC ${d.email} : ${e.message}`);
    }
    await new Promise((ok) => setTimeout(ok, 400));
  }
  console.log(`${valides} profils validés, ${partis} emails partis.`);
} else {
  console.log("Options : --liste | --essai <adresse> [--metier director] | --envoyer [--max N]");
}
