// Message de bienvenue à un nouveau profil resté presque vide (31/12/2026,
// Sarah : « Tu pourrais adapter mon email cinefan en changeant le début car ce
// n'est plus un bug ou oubli de notre part », « Oui version anglaise »).
// Le texte est celui du message CinéFan (scripts/excuses-profils-non-valides.mjs),
// début changé. En anglais par défaut, en français avec --francais.
//
//   node scripts/bienvenue-profil-vide.mjs <adresse> [--francais]
//
// Ne change rien au compte : n'envoie que l'email, avec un lien magique vers /profil.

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
const SITE = "https://www.wefilmgood.com";
const echapper = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const adresse = process.argv[2];
if (!adresse) throw new Error("Usage : node scripts/bienvenue-profil-vide.mjs <adresse>");

const { data, error } = await supabase.auth.admin.generateLink({ type: "magiclink", email: adresse });
if (error || !data?.properties?.hashed_token) throw new Error(error?.message ?? "pas de lien");
// Ne jamais créer de compte au passage (même garde que le site).
if (!data.user.last_sign_in_at && Date.now() - new Date(data.user.created_at).getTime() < 15_000) {
  await supabase.auth.admin.deleteUser(data.user.id);
  throw new Error("aucun compte à cette adresse");
}
const lien = `${SITE}/auth/confirm?${new URLSearchParams({ token_hash: data.properties.hashed_token, type: "magiclink", next: "/profil" })}`;

const FRANCAIS = process.argv.includes("--francais");

const html = FRANCAIS ? `
    <div style="font-family: Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 520px; font-size: 15px; line-height: 1.5;">
      <p>Bonjour,</p>
      <p>Merci pour ton inscription sur WeFilmGood, et bienvenue ! Ton compte est bien créé, mais ton profil est encore presque vide : nous n'avons qu'un prénom.</p>
      <p>Tu fais dès maintenant partie des CinéFans : ceux qui découvriront bientôt, chaque semaine, un nouveau projet de film et voteront pour leur CinéCrush (les projets que tu aimerais voir portés à l'écran).</p>
      <p>Et si le cinéma est ton métier, réponds simplement à ce message avec un lien vers ton travail (site, fiche IMDb, bande démo…) : nous validerons ton profil professionnel.</p>
      <p>En attendant, prends deux petites minutes pour personnaliser ton profil (ton nom, une photo, ton pays, ta ville et ton CinéVibe) afin que la communauté puisse te découvrir :</p>
      <p style="margin: 28px 0;">
        <a href="${lien}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 6px; text-decoration: none; font-weight: 600;">Compléter mon profil</a>
      </p>
      <p>(Ce lien est valable 24 h. Passé ce délai, tu peux te connecter directement sur <a href="${SITE}/connexion" style="color: #DA2C25;">wefilmgood.com</a> avec ton adresse : <strong>${echapper(adresse)}</strong>).</p>
      <p>À très vite sur WeFilmGood et joyeuses fêtes de fin d'année !<br>L'équipe de la Maison des Scénaristes</p>
      <p style="margin-top: 28px;"><a href="${SITE}"><img src="${SITE}/label-wfg.png" alt="WeFilmGood" width="110" style="display: block; width: 110px; height: auto; border: 0;"></a></p>
    </div>` : `
    <div style="font-family: Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 520px; font-size: 15px; line-height: 1.5;">
      <p>Hello,</p>
      <p>Thank you for signing up on WeFilmGood, and welcome! Your account has been created, but your profile is still almost empty: we only have a first name.</p>
      <p>You are now one of the CinéFans: those who will soon discover a new film project every week and vote for their CinéCrush (the projects you would love to see on screen).</p>
      <p>And if cinema is your profession, simply reply to this message with a link to your work (website, IMDb page, showreel…): we will approve your professional profile.</p>
      <p>In the meantime, take a couple of minutes to personalise your profile (your name, a photo, your country, your city and your CinéVibe) so that the community can get to know you:</p>
      <p style="margin: 28px 0;">
        <a href="${lien}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 6px; text-decoration: none; font-weight: 600;">Complete my profile</a>
      </p>
      <p>(This link is valid for 24 hours. After that, you can sign in directly at <a href="${SITE}/connexion" style="color: #DA2C25;">wefilmgood.com</a> with your address: <strong>${echapper(adresse)}</strong>.)</p>
      <p>See you soon on WeFilmGood, and happy holidays!<br>The Maison des Scénaristes team</p>
      <p style="margin-top: 28px;"><a href="${SITE}"><img src="${SITE}/label-wfg.png" alt="WeFilmGood" width="110" style="display: block; width: 110px; height: auto; border: 0;"></a></p>
    </div>`;

const r = await fetch("https://api.brevo.com/v3/smtp/email", {
  method: "POST",
  headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
  body: JSON.stringify({
    sender: { email: env.BREVO_SENDER_EMAIL, name: env.BREVO_SENDER_NAME || "WeFilmGood" },
    to: [{ email: adresse }],
    replyTo: env.ADMIN_REPLY_TO ? { email: env.ADMIN_REPLY_TO, name: "WeFilmGood" } : undefined,
    subject: FRANCAIS ? "Bienvenue sur WeFilmGood ! 🎬" : "Welcome to WeFilmGood! 🎬",
    htmlContent: html,
    tags: ["bienvenue-profil-vide"],
  }),
});
if (!r.ok) throw new Error(`Brevo ${r.status} : ${(await r.text()).slice(0, 200)}`);
console.log(`Message de bienvenue envoyé à ${adresse}.`);
