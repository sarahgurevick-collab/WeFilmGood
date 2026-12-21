// L'email aux CinéFans avec un métier qui sont dans l'équipe d'un projet
// (Sarah, 21/12/2026). Ce sont de vrais comptes de WFG 1, jamais validés comme
// professionnels, rangés CinéFans le 08/10 : ils ont un nom, un métier et une
// place acceptée dans une équipe, mais ne se sont jamais connectés sur WFG 2.
// Texte de Sarah (21/12), d'après la relance du 20/12
// (scripts/relancer-talents-equipe.mjs).
//
//   node scripts/ecrire-cinefans-equipe.mjs --liste
//       montre qui recevrait l'email et son texte, n'envoie rien
//   node scripts/ecrire-cinefans-equipe.mjs --envoyer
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
const JOURNAL = `${DOSSIER}/cinefans-equipe-envoyes.tsv`;

const args = process.argv.slice(2);

function echapper(texte) {
  return texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Les CinéFans avec un métier présents dans une équipe (lecture seule). */
function destinataires() {
  const sql = `
    select coalesce(json_agg(t order by t.email), '[]') from (
      select u.id, u.email, nullif(trim(pr.first_name), '') as prenom,
        json_agg(json_build_object(
          'titre', p.title,
          'porteur', coalesce(nullif(o.display_name, ''), nullif(o.full_name, '')),
          'metier', r.label_fr
        ) order by p.title) as projets
      from auth.users u
      join public.profiles pr on pr.id = u.id
      join public.project_co_authors c on c.profile_id = u.id and c.status = 'accepte'
      join public.projects p on p.id = c.project_id and p.masque_par_admin_le is null and p.owner_id <> u.id
      join public.profiles o on o.id = p.owner_id
      left join public.roles r on r.slug = c.role_slug
      where pr.category::text = 'cinephile'
        and pr.anonymized_at is null and pr.departed_at is null
        and exists (select 1 from public.profile_roles m where m.profile_id = u.id and m.role_slug <> 'lecteur')
        and not exists (select 1 from public.cinefans_confirmes k where k.profile_id = u.id)
        and u.last_sign_in_at is null
        and u.email not like '%@sans-adresse.invalid'
        and not exists (select 1 from public.mailing_desinscriptions d where d.profile_id = u.id)
      group by u.id, u.email, pr.first_name
    ) t`;
  const sortie = execFileSync("docker", ["exec", "supabase-db", "psql", "-U", "postgres", "-At", "-c", sql], {
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(sortie);
}

function liste(titres) {
  const t = titres.map((x) => `« ${echapper(x)} »`);
  return t.length === 1 ? t[0] : `${t.slice(0, -1).join(", ")} et ${t[t.length - 1]}`;
}

/** Une phrase par porteur et par métier : « X t'avait inscrit… comme … de son projet « … ». » */
function phrasesProjets(projets) {
  const groupes = new Map();
  for (const p of projets) {
    const cle = `${p.porteur}\u0000${p.metier ?? ""}`;
    if (!groupes.has(cle)) groupes.set(cle, { porteur: p.porteur, metier: p.metier, titres: [] });
    groupes.get(cle).titres.push(p.titre);
  }
  return [...groupes.values()]
    .map((g) => {
      const metier = g.metier ? ` comme ${echapper(g.metier.charAt(0).toLowerCase() + g.metier.slice(1))}` : "";
      const quoi = g.titres.length === 1 ? "de son projet" : "de ses projets";
      return `${echapper(g.porteur)} t'avait inscrit sur WeFilmGood${metier} ${quoi} ${liste(g.titres)}.`;
    })
    .join("<br>");
}

function composer(d, lien, adresse) {
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; font-size: 15px; line-height: 1.55; color: #111; max-width: 560px;">
      <p>${d.prenom ? `Bonjour ${echapper(d.prenom.charAt(0).toUpperCase() + d.prenom.slice(1))},` : "Bonjour,"}</p>
      <p>${phrasesProjets(d.projets)}</p>
      <p>WeFilmGood et la Maison des Scénaristes sont maintenant réunis en une seule plateforme, avec de nombreuses améliorations et des nouveautés. Ton profil y a été repris, mais il n'a jamais été validé comme profil professionnel. Il est certainement incomplet. Ta photo et ta bio à jour sont importantes : c'est la bio qui permet de te connecter grâce aux mots-clés. Si tu as quelques minutes pour remplir le CinéVibe, c'est cool.</p>
      <p>Pour que tu apparaisses dans l'équipe du film avec ton métier, clique sur le bouton ci-dessous : il ouvre directement ta fiche, sans mot de passe. Vérifie ton métier et ajoute ta photo.</p>
      <p style="margin: 28px 0;">
        <a href="${lien}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 6px; text-decoration: none; font-weight: 600;">Compléter mon profil</a>
      </p>
      <p>Ce lien est valable 24 h. Passé ce délai, connecte-toi sur <a href="${SITE}/connexion" style="color: #DA2C25;">wefilmgood.com</a> avec cette adresse : <strong>${echapper(adresse)}</strong>.</p>
      <p>À bientôt<br>Sarah et Nicolas</p>
      <p style="margin-top: 28px;"><a href="${SITE}"><img src="${SITE}/label-wfg.png" alt="WeFilmGood" width="110" style="display: block; width: 110px; height: auto; border: 0;"></a></p>
    </div>`;
}

const objet = (d) => `Connais-tu le projet « ${d.projets[0].titre} » ?`;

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
      tags: ["cinefans-equipe"],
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
  for (const d of aFaire) {
    const texte = composer(d, "LIEN", d.email).replace(/<br>/g, "\n").replace(/<[^>]+>/g, "").replace(/\n\s+/g, "\n").trim();
    console.log(`--- ${d.email}\nObjet : ${objet(d)}\n${texte.split("\n").slice(0, 2).join("\n")}\n`);
  }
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
