// L'email aux CinéFans de WFG 1 sans métier, ou confirmés CinéFans par Sarah
// sur /admin/cinefans-metier (Sarah, 21/12/2026). Les CinéFans inscrits
// directement sur WFG 2 n'en sont pas (« Ce sont des VRAIS cinefan »).
// Texte et objet de Sarah (21/12).
//
//   node scripts/ecrire-cinefans-wfg1.mjs --liste
//       montre qui recevrait l'email, n'envoie rien
//   node scripts/ecrire-cinefans-wfg1.mjs --envoyer
//       l'envoi réel ; chaque email parti est noté dans le journal, personne
//       ne le reçoit deux fois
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
const DOSSIER = `${homedir()}/imports/relance-equipe`;
const JOURNAL = `${DOSSIER}/cinefans-wfg1-envoyes.tsv`;

const args = process.argv.slice(2);

function echapper(texte) {
  return texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Les CinéFans de WFG 1 sans métier ou confirmés CinéFans (lecture seule). */
function destinataires() {
  const sql = `
    select coalesce(json_agg(t order by t.email), '[]') from (
      select u.id, u.email, nullif(trim(pr.first_name), '') as prenom
      from auth.users u
      join public.profiles pr on pr.id = u.id
      where pr.category::text = 'cinephile'
        and pr.anonymized_at is null and pr.departed_at is null
        and (exists (select 1 from public.cinefans_confirmes k where k.profile_id = u.id)
          or not exists (select 1 from public.profile_roles m where m.profile_id = u.id and m.role_slug <> 'lecteur'))
        and u.raw_user_meta_data->>'imported_from' is not null
        and u.last_sign_in_at is null
        and u.email not like '%@sans-adresse.invalid'
        and not exists (select 1 from public.mailing_desinscriptions d where d.profile_id = u.id)
    ) t`;
  const sortie = execFileSync("docker", ["exec", "supabase-db", "psql", "-U", "postgres", "-At", "-c", sql], {
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(sortie);
}

function composer(d, lien, adresse) {
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; font-size: 15px; line-height: 1.55; color: #111; max-width: 560px;">
      <p>${d.prenom ? `Bonjour ${echapper(d.prenom.charAt(0).toUpperCase() + d.prenom.slice(1))},` : "Bonjour,"}</p>
      <p>Tu t'étais inscrit sur WeFilmGood. La plateforme et le site de la Maison des Scénaristes sont maintenant réunis, avec de nombreuses améliorations et des nouveautés.</p>
      <p>Ton profil y a été repris comme CinéFan : c'est la place de celles et ceux qui aiment le cinéma sans en faire leur métier. Ils participent au CinéCrush et ont accès à une programmation de films en accès gratuit (janvier 2027).</p>
      <p>Si tu travailles dans le cinéma ou si tu écris, réponds simplement à cet email en nous donnant ton métier : nous changerons ton profil.</p>
      <p>Si tu es bien CinéFan, alors bienvenue !<br>Ton profil est certainement incomplet. Ajoute ta photo et, s'il te plaît, prends quelques minutes pour nous dire quels sont tes 3 films préférés et remplir le CinéVibe.</p>
      <p>Clique sur le bouton ci-dessous : il ouvre directement ton profil, sans mot de passe.</p>
      <p style="margin: 28px 0;">
        <a href="${lien}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 6px; text-decoration: none; font-weight: 600;">Compléter mon profil</a>
      </p>
      <p>Ce lien est valable 24 h. Passé ce délai, connecte-toi sur <a href="${SITE}/connexion" style="color: #DA2C25;">wefilmgood.com</a> avec cette adresse : <strong>${echapper(adresse)}</strong>.</p>
      <p>À bientôt<br>Sarah et Nicolas</p>
      <p style="margin-top: 28px;"><a href="${SITE}"><img src="${SITE}/label-wfg.png" alt="WeFilmGood" width="110" style="display: block; width: 110px; height: auto; border: 0;"></a></p>
    </div>`;
}

const objet = () => "WeFilmGood fait peau neuve avec des nouveautés : ton profil t'attend";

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
      tags: ["cinefans-wfg1"],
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
const aFaire = tous.filter((d) => !dejaPartis.has(d.id));

if (args.includes("--liste")) {
  for (const d of aFaire) console.log(`${d.prenom ? `Bonjour ${d.prenom.charAt(0).toUpperCase() + d.prenom.slice(1)},` : "Bonjour,"}`);
  console.log(`${tous.length} personnes, ${dejaPartis.size} déjà écrites, ${aFaire.length} à écrire.`);
} else if (args.includes("--envoyer")) {
  mkdirSync(DOSSIER, { recursive: true });
  let partis = 0;
  for (const d of aFaire) {
    try {
      await envoyer(d.email, objet(d), composer(d, await lienPour(d.email), d.email));
      appendFileSync(JOURNAL, `${new Date().toISOString()}\t${d.id}\t${d.email}\n`);
      partis++;
    } catch (e) {
      console.error(`ÉCHEC ${d.email} : ${e.message}`);
    }
    await new Promise((ok) => setTimeout(ok, 400));
  }
  console.log(`${partis} emails partis, ${aFaire.length - partis} restent.`);
} else {
  console.log("Options : --liste | --envoyer");
}
