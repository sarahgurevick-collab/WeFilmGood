// La relance des talents d'équipe repris de WFG 1 (Sarah, 20/12/2026).
//
// Sur WFG 1, le porteur d'un projet tapait l'adresse et le métier de ses
// équipiers. Ces adresses ont chacune un profil vide rattaché au projet
// (0166). Tant que le talent ne s'est pas connecté AVEC CETTE ADRESSE, il
// risque de s'inscrire avec une autre et de ne jamais être relié au projet.
// Cet email lui envoie le lien qui ouvre directement son profil.
//
// Texte de Sarah (20/12), un seul email par personne (tous ses projets
// cités), même texte pour les producteurs.
//
//   node scripts/relancer-talents-equipe.mjs --liste
//       montre qui recevrait l'email, n'envoie rien
//   node scripts/relancer-talents-equipe.mjs --essai adresse@exemple.fr
//       envoie deux exemples à cette adresse (un projet, plusieurs projets) ;
//       le lien est celui du compte de cette adresse, jamais celui d'un talent
//   node scripts/relancer-talents-equipe.mjs --envoyer [--max 50]
//   node scripts/relancer-talents-equipe.mjs --envoyer --adresse-corrigee a@b.fr
//       un seul talent, dont l'adresse vient d'être corrigée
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
const JOURNAL = `${DOSSIER}/envoyes.tsv`;

// Projets que Sarah ne veut pas relancer (20/12 : « SANCTION BAFA », trop ancien).
const ECARTES = ["3e285cfd-7028-4947-a4af-8a7faab9c113"];

const args = process.argv.slice(2);
const option = (nom) => (args.includes(nom) ? (args[args.indexOf(nom) + 1] ?? "") : null);

function echapper(texte) {
  return texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Les talents à relancer, avec leurs projets (lecture seule). */
function destinataires() {
  const sql = `
    select coalesce(json_agg(t order by t.email), '[]') from (
      select u.id, u.email, nullif(trim(pr.first_name), '') as prenom,
        json_agg(json_build_object(
          'id', p.id,
          'titre', p.title,
          'date', w.date,
          'porteur', coalesce(nullif(o.display_name, ''), nullif(o.full_name, '')),
          'metier', r.label_fr
        ) order by p.title) as projets
      from auth.users u
      join public.project_co_authors c on c.profile_id = u.id and c.status = 'accepte'
      join public.projects p on p.id = c.project_id and p.masque_par_admin_le is null
        and p.id::text <> all (array[${ECARTES.map((id) => `'${id}'`).join(", ")}])
      left join wfg1.projects w on w.project_id::text = p.legacy_id::text
      join public.profiles o on o.id = p.owner_id
      join public.profiles pr on pr.id = u.id
      left join public.roles r on r.slug = c.role_slug
      where u.raw_user_meta_data->>'imported_from' = 'equipe_wfg1'
        and u.last_sign_in_at is null
        and u.email not like '%@sans-adresse.invalid'
        -- Seulement les fiches sans nom ni prénom (Sarah, 20/12).
        and coalesce(pr.first_name, '') = '' and coalesce(pr.full_name, '') = '' and coalesce(pr.display_name, '') = ''
        and not exists (select 1 from public.mailing_desinscriptions d where d.profile_id = u.id)
      group by u.id, u.email, pr.first_name
    ) t`;
  const sortie = execFileSync("docker", ["exec", "supabase-db", "psql", "-U", "postgres", "-At", "-c", sql], {
    encoding: "utf8",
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
    <div style="font-family: Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 520px; font-size: 15px; line-height: 1.5;">
      <p>${d.prenom ? `Bonjour ${echapper(d.prenom)},` : "Bonjour,"}</p>
      <p>${phrasesProjets(d.projets)}</p>
      <p>Ton profil n'a jamais été relié au projet car il était incomplet. ${d.prenom ? "Il manque ta photo." : "Il manque ton nom et ta photo."} C'était difficilement détectable avec l'ancienne version du site. Maintenant WeFilmGood et la Maison des Scénaristes sont réunis en une seule plateforme avec de nombreuses améliorations et de nouveautés. N'hésite pas à revenir vers nous si tu remarques un bug.</p>
      <p>Ta place dans l'équipe du film t'attend. Pour la retrouver, clique sur le bouton ci-dessous : il ouvre directement ta fiche, sans mot de passe. Tu verras une belle amélioration côté design :)</p>
      <p style="margin: 28px 0;">
        <a href="${lien}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 6px; text-decoration: none; font-weight: 600;">Rejoindre le projet</a>
      </p>
      <p>Ce lien est valable 24 h. Passé ce délai, connecte-toi sur <a href="${SITE}/connexion" style="color: #DA2C25;">wefilmgood.com</a> avec cette adresse : <strong>${echapper(adresse)}</strong>. C'est elle qui te relie au projet.</p>
      <p>Tu es attendu !</p>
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
      tags: ["relance-equipe-wfg1"],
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

// --projets-recents N : seulement les talents des N projets les plus récents
// (date du projet sur WFG 1 ; un projet sans date connue passe en dernier).
const nRecents = Number(option("--projets-recents")) || 0;
let retenus = tous;
if (nRecents) {
  const dates = new Map();
  for (const d of tous) for (const p of d.projets) dates.set(p.id, p.date ?? "");
  const recents = new Set([...dates].sort((a, b) => b[1].localeCompare(a[1])).slice(0, nRecents).map(([id]) => id));
  retenus = tous.filter((d) => d.projets.some((p) => recents.has(p.id)));
  const bornes = [...dates].filter(([id]) => recents.has(id)).map(([, date]) => date).sort();
  console.log(`${recents.size} projets les plus récents : du ${bornes[0].slice(0, 10)} au ${bornes[bornes.length - 1].slice(0, 10)}.`);
}
// --adresse-corrigee <adresse> : l'adresse d'un talent a été corrigée après un
// premier envoi resté sans remise ; on lui écrit à lui seul, malgré le journal.
const corrigee = option("--adresse-corrigee");
const aFaire = corrigee
  ? tous.filter((d) => d.email === corrigee)
  : retenus.filter((d) => !dejaPartis.has(d.id));

if (args.includes("--liste")) {
  for (const d of aFaire) console.log(`${d.email}\t${d.projets.map((p) => `${p.titre} (${p.metier}, ${p.porteur})`).join(" ; ")}`);
  console.log(`\n${retenus.length} personnes, ${dejaPartis.size} déjà relancées, ${aFaire.length} à relancer.`);
} else if (option("--essai")) {
  const adresse = option("--essai");
  // Un exemple avec prénom connu, un sans (plusieurs projets).
  const exemples = [tous.find((d) => d.prenom), tous.find((d) => !d.prenom && d.projets.length > 1)].filter(Boolean);
  for (const d of exemples) {
    // Un lien neuf remplace le précédent : seul le dernier essai reçu ouvre.
    const lien = await lienPour(adresse);
    await envoyer(adresse, `[Essai] ${objet(d)}`, composer(d, lien, adresse));
    console.log(`Essai envoyé à ${adresse} (${d.projets.length} projet(s)).`);
  }
} else if (args.includes("--envoyer")) {
  const max = Number(option("--max")) || aFaire.length;
  mkdirSync(DOSSIER, { recursive: true });
  let partis = 0;
  for (const d of aFaire.slice(0, max)) {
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
  console.log("Options : --liste | --essai <adresse> | --envoyer [--max N]");
}
