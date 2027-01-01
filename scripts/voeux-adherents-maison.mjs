// Les vœux aux anciens adhérents de la Maison des Scénaristes (Sarah,
// 01/01/2027 : « j'aimerai envoyer un email à ces profil qui viennent de
// boite_cm », « cela vient de la fusion avec le site de la Maison des
// scenaristes », « une proposition d'email qui commencerait par "tous nos
// voeux pour cette nouvelle année" »).
//
// Le 30/10/2026, un profil a été créé sur WFG 2 pour les adhérents retrouvés
// dans les anciennes boîtes de la Maison (imported_from = 'boite_cm', puis
// 'boite_lm' le même jour : « envoie aussi aux 294 de l'autre boîte ») ; personne
// n'a été prévenu. Le message leur dit d'où vient ce profil et les invite à
// le compléter. Texte : deuxième et troisième paragraphes de Sarah (01/01),
// le reste proposé puis gardé par elle (« Le reste ne change pas »).
//
// Ne reçoivent rien : les désinscrits et ceux dont le profil a déjà une bio
// et une photo (« presque vide » serait faux). Année d'adhésion inconnue : la
// phrase part sans l'année (01/01, Sarah : « Oui, sans l'année »).
//
//   node scripts/voeux-adherents-maison.mjs --liste
//   node scripts/voeux-adherents-maison.mjs --essai <adresse>
//       un exemple à cette adresse ; le lien est celui du compte de cette adresse
//   node scripts/voeux-adherents-maison.mjs --envoyer [--max 50]
//       chaque email parti est noté dans le journal, personne ne le reçoit deux fois
//
// Le journal contient des adresses : il reste hors du dépôt (~/imports).
// Ne change rien aux comptes.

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
const DOSSIER = `${homedir()}/imports/voeux-adherents-maison`;
const JOURNAL = `${DOSSIER}/envoyes.tsv`;
const ETIQUETTE = "voeux-adherents-maison";
const OBJET = "Ton profil t'attend sur WeFilmGood 🎬";

const args = process.argv.slice(2);
const option = (nom) => (args.includes(nom) ? (args[args.indexOf(nom) + 1] ?? "") : null);
const sql = (requete) =>
  execFileSync("docker", ["exec", "supabase-db", "psql", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1", "-c", requete], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
const echapper = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Les profils venus de la boîte de la Maison (lecture seule). */
function destinataires() {
  return JSON.parse(
    sql(`
    select coalesce(json_agg(t order by t.email), '[]') from (
      select p.id, u.email, nullif(trim(p.first_name), '') as prenom,
             (select max(a.annee) from public.adhesions_maison a where a.profile_id = p.id) as annee,
             (nullif(trim(p.biofilmo), '') is not null and p.avatar_url is not null) as complet,
             exists (select 1 from public.mailing_desinscriptions d where d.profile_id = p.id) as desinscrit
        from public.profiles p
        join auth.users u on u.id = p.id
       where u.raw_user_meta_data->>'imported_from' in ('boite_cm', 'boite_lm')
         and p.anonymized_at is null and p.departed_at is null
         and u.email not like '%@sans-adresse.invalid'
    ) t`),
  );
}

function composer(d, lien, adresse) {
  return `
    <div style="font-family: Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 520px; font-size: 15px; line-height: 1.5;">
      <p>${d.prenom ? `Bonjour ${echapper(d.prenom)},` : "Bonjour,"}</p>
      <p>Tous nos vœux pour cette nouvelle année !</p>
      <p>Tu as adhéré à la Maison des Scénaristes${d.annee ? ` en ${d.annee}` : ""}. Depuis, le site de la Maison des Scénaristes et WeFilmGood ne font plus qu'un : pour nos 10 ans, nous avons lancé une nouvelle version de la plateforme, avec plein de nouveautés et l'ambition de développer une véritable communauté afin de faciliter le développement et la mise en production des projets.</p>
      <p>Ton profil est encore presque vide. Prends quelques minutes pour le compléter (ta photo, ton parcours, ta ville et ton pays) afin que la communauté puisse te découvrir :</p>
      <p style="margin: 28px 0;">
        <a href="${lien}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 6px; text-decoration: none; font-weight: 600;">Compléter mon profil</a>
      </p>
      <p>(Ce lien est valable 24 h. Passé ce délai, tu peux te connecter directement sur <a href="${SITE}/connexion" style="color: #DA2C25;">wefilmgood.com</a> avec ton adresse : <strong>${echapper(adresse)}</strong>.)</p>
      <p>Si tu ne souhaites pas garder ce profil, réponds simplement à ce message : nous le supprimerons.</p>
      <p>À très vite sur WeFilmGood !<br>L'équipe de la Maison des Scénaristes</p>
      <p style="margin-top: 28px;"><a href="${SITE}"><img src="${SITE}/label-wfg.png" alt="WeFilmGood" width="110" style="display: block; width: 110px; height: auto; border: 0;"></a></p>
    </div>`;
}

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
      tags: [ETIQUETTE],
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
const aEcrire = tous.filter((d) => !d.desinscrit && !d.complet && !dejaPartis.has(d.id));

if (args.includes("--liste")) {
  console.log(
    `${tous.length} profils ; ${tous.filter((d) => d.desinscrit).length} désinscrits, ${tous.filter((d) => !d.annee).length} sans année d'adhésion, ` +
      `${tous.filter((d) => d.complet).length} déjà complets, ${dejaPartis.size} déjà écrits ; ${aEcrire.length} emails à envoyer.`,
  );
} else if (option("--essai")) {
  const adresse = option("--essai");
  const d = tous.find((x) => x.prenom && x.annee);
  await envoyer(adresse, `[Essai] ${OBJET}`, composer(d, await lienPour(adresse), adresse));
  console.log(`Essai envoyé (année d'exemple : ${d.annee}).`);
} else if (args.includes("--envoyer")) {
  const max = Number(option("--max")) || aEcrire.length;
  mkdirSync(DOSSIER, { recursive: true });
  let partis = 0;
  for (const d of aEcrire.slice(0, max)) {
    try {
      await envoyer(d.email, OBJET, composer(d, await lienPour(d.email), d.email));
      appendFileSync(JOURNAL, `${new Date().toISOString()}\t${d.id}\t${d.email}\n`);
      partis++;
    } catch (e) {
      console.error(`ÉCHEC ${d.email} : ${e.message}`);
    }
    await new Promise((ok) => setTimeout(ok, 400));
  }
  console.log(`${partis} emails partis.`);
} else {
  console.log("Options : --liste | --essai <adresse> | --envoyer [--max N]");
}
