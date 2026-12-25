import "server-only";
import { invitantDuVisiteur } from "@/lib/recommandations";

import { headers } from "next/headers";
import { echapper, envoyerEmail } from "@/lib/brevo";
import { createAdminClient } from "@/lib/supabase/admin";
import { HOTE, SITE } from "@/lib/adresse-du-site";

/**
 * Connexion et inscription sans mot de passe : on reçoit un lien par email.
 *
 * Le lien est fabriqué ici, avec la clé de service, puis envoyé par Brevo —
 * pas par Supabase. Son service d'envoi intégré plafonne à quelques emails
 * par heure pour tout le site, ce qui bloquerait la connexion des membres.
 *
 * Le lien pointe vers /auth/confirm, qui demande un clic avant d'ouvrir la
 * session : certaines messageries « visitent » les liens reçus pour les
 * analyser, ce qui suffirait à consommer un lien à usage unique.
 */

/** Un chemin interne au site, jamais une adresse extérieure. */
export function cheminSur(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/";
  return next;
}

async function origineDuSite() {
  const h = await headers();
  const hote = h.get("host") ?? HOTE;
  const protocole = h.get("x-forwarded-proto") ?? (hote.startsWith("localhost") ? "http" : "https");
  return `${protocole}://${hote}`;
}

// Empêche de bombarder une adresse de liens en cliquant en boucle.
const derniersEnvois = new Map<string, number>();
const DELAI_ENTRE_DEUX_ENVOIS = 60_000;

function tropTot(email: string) {
  const maintenant = Date.now();
  const dernier = derniersEnvois.get(email);
  if (dernier && maintenant - dernier < DELAI_ENTRE_DEUX_ENVOIS) return true;
  derniersEnvois.set(email, maintenant);
  return false;
}

/*
 * Limite par visiteur. Du 1er au 8 juin 2026, un robot a créé 762 faux
 * comptes sur WFG 1 avec à chaque fois l'adresse email d'un inconnu, pour
 * lui faire recevoir notre mail de bienvenue. Il change d'adresse email à
 * chaque essai, mais pas d'adresse de connexion (IP) : c'est elle qu'on
 * compte. Au-delà du plafond, on ne crée rien et on n'envoie rien, mais
 * l'écran reste le même pour ne pas renseigner le robot.
 */
const envoisParVisiteur = new Map<string, number[]>();
const FENETRE = 60 * 60_000; // une heure
const MAX_INSCRIPTIONS_PAR_HEURE = 5;
const MAX_CONNEXIONS_PAR_HEURE = 20;

async function adresseDuVisiteur() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "inconnu";
}

async function visiteurTropActif(plafond: number, quoi: string) {
  const ip = await adresseDuVisiteur();
  const maintenant = Date.now();
  const recents = (envoisParVisiteur.get(ip) ?? []).filter((t) => maintenant - t < FENETRE);
  if (recents.length >= plafond) {
    envoisParVisiteur.set(ip, recents);
    console.warn(`Lien magique : ${quoi} refusée, plus de ${plafond} par heure depuis ${ip}`);
    return true;
  }
  recents.push(maintenant);
  envoisParVisiteur.set(ip, recents);
  if (envoisParVisiteur.size > 5000) {
    for (const [cle, dates] of envoisParVisiteur) {
      if (dates.every((t) => maintenant - t >= FENETRE)) envoisParVisiteur.delete(cle);
    }
  }
  return false;
}

/*
 * Plafond pour tout le site (13/12/2026, Sarah) : un robot qui change
 * d'adresse IP passe sous la limite par visiteur. On compte donc les comptes
 * créés, dans la base (le compte survit à un redémarrage), sur une heure et
 * sur 24 heures. Repères : 3 inscriptions par jour en moyenne, records à 26
 * en une heure et 56 en un jour ; l'attaque de juin 2026 en faisait une
 * centaine par jour.
 * - ALERTE : un email part à la Maison, les inscriptions continuent.
 * - PAUSE : plus aucun nouveau compte par les formulaires, et un email.
 * Les membres se connectent normalement dans les deux cas.
 */
const ALERTE = { heure: 10, jour: 30 };
const PAUSE = { heure: 30, jour: 100 };
const DELAI_ENTRE_DEUX_ALERTES = 6 * 60 * 60_000;
const dernieresAlertes = { alerte: 0, pause: 0 };

async function siteTropSollicite(admin: NonNullable<ReturnType<typeof createAdminClient>>) {
  const { data, error } = await admin.rpc("inscriptions_recentes").single<{ heure: number; jour: number }>();
  if (error || !data) {
    // Un compteur en panne ne doit pas fermer les inscriptions.
    console.error("Lien magique : compteur d'inscriptions indisponible", error?.message);
    return false;
  }
  const atteint = (seuil: typeof PAUSE) => data.heure >= seuil.heure || data.jour >= seuil.jour;
  const enPause = atteint(PAUSE);
  if (!enPause && !atteint(ALERTE)) return false;

  const niveau = enPause ? "pause" : "alerte";
  console.warn(`Inscriptions, ${niveau} : ${data.heure} en une heure, ${data.jour} en 24 heures`);
  const destinataire = process.env.ADMIN_REPLY_TO;
  if (destinataire && Date.now() - dernieresAlertes[niveau] >= DELAI_ENTRE_DEUX_ALERTES) {
    dernieresAlertes[niveau] = Date.now();
    const parti = await envoyerEmail({
      to: [{ email: destinataire }],
      subject: enPause
        ? "Alerte WeFilmGood : les inscriptions sont en pause"
        : "Alerte WeFilmGood : beaucoup d'inscriptions",
      htmlContent:
        `<p>Comptes créés : ${data.heure} depuis une heure, ${data.jour} depuis 24 heures.</p>` +
        (enPause
          ? `<p>Les nouvelles inscriptions sont en pause (plafond : ${PAUSE.heure} par heure ou ${PAUSE.jour} en 24 heures). Elles reprennent seules quand le nombre redescend. Les membres déjà inscrits se connectent normalement.</p>`
          : `<p>Les inscriptions continuent. Elles se mettront en pause à ${PAUSE.heure} par heure ou ${PAUSE.jour} en 24 heures.</p>`) +
        "<p>Si ces comptes te semblent faux, préviens Claude.</p>",
    });
    if (!parti) dernieresAlertes[niveau] = 0;
  }
  return enPause;
}

/**
 * Vrai si le formulaire a été rempli par un robot : le champ piège (invisible
 * pour une personne, rempli par les robots qui complètent tout) contient
 * quelque chose, ou le prénom/nom contient des chiffres, comme les
 * « Dg54asdkfoda+- » de juin 2026. L'appelant affiche alors l'écran habituel
 * sans rien faire.
 */
export function rempliParUnRobot(formData: FormData) {
  const piege = (formData.get("website") as string | null)?.trim();
  if (piege) return true;
  const noms = ["first_name", "last_name", "full_name"]
    .map((champ) => (formData.get(champ) as string | null) ?? "")
    .join(" ");
  return /\d/.test(noms);
}

/**
 * Entrée unique (05/11/2026, Sarah, comme chez Vimeo) : l'adresse a-t-elle
 * déjà un compte ? Oui → lien de connexion ; non → on demande prénom et nom.
 * Compté dans le plafond des connexions par visiteur : au-delà, on répond
 * « connue » (rien n'est envoyé, l'écran ne renseigne pas un robot).
 */
export async function adresseConnue(email: string): Promise<boolean> {
  if (await visiteurTropActif(MAX_CONNEXIONS_PAR_HEURE, "vérification d'adresse")) return true;
  const admin = createAdminClient();
  if (!admin) return true;
  const { data, error } = await admin.rpc("adresse_deja_utilisee", { p_email: email });
  if (error) {
    console.error("Lien magique : vérification d'adresse impossible", error.message);
    return true;
  }
  return Boolean(data);
}

/**
 * Une adresse gardée en réserve (profils_autres_adresses : ancienne adresse,
 * profil en double réuni) ouvre le profil auquel elle est rattachée — Sarah,
 * 07/12/2026. Renvoie l'adresse principale de ce compte, ou rien.
 */
export async function compteDUneAdresseEnReserve(email: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data: reserve } = await admin
    .from("profils_autres_adresses")
    .select("profile_id")
    .ilike("email", email.replace(/[\\%_]/g, "\\$&"))
    .limit(2);
  if (!reserve || reserve.length !== 1) return null;
  const { data } = await admin.auth.admin.getUserById(reserve[0].profile_id);
  return data.user?.email ?? null;
}

async function lienVers(tokenHash: string, type: "magiclink" | "invite", next: string) {
  const params = new URLSearchParams({ token_hash: tokenHash, type, next: cheminSur(next) });
  return `${await origineDuSite()}/auth/confirm?${params.toString()}`;
}

/**
 * La mention des conditions d'utilisation, dans l'email, avant le bouton du
 * lien (07/12, Sarah : « Je la mettrais plutôt dans l'email, avant de
 * cliquer sur le lien ») : la case email de l'accueil et du CinéCrush ne la
 * porte pas. Le texte est celui de la page de connexion.
 */
const MENTION_CGU =
  `<p style="font-size: 13px; color: #666;">En te connectant à WeFilmGood, tu acceptes nos <a href="${SITE}/cguv" style="color: #666;">conditions d'utilisation</a> et reconnais avoir pris connaissance de notre politique de confidentialité.</p>`;

/**
 * Le rappel « pas de mot de passe », dans l'email, juste au-dessus du bouton
 * (07/12, Sarah : « Cette phrase sera mieux dans l'email. Ils auront oublié
 * d'ici là ») : il a quitté la page de connexion. Textes validés par Sarah.
 */
const SANS_MOT_DE_PASSE_CONNEXION = `<p>Pas de mot de passe : ce lien suffit pour te connecter.</p>`;
const SANS_MOT_DE_PASSE_ACTIVATION = `<p>Pas de mot de passe : ce lien suffit pour activer ton profil.</p>`;

export function gabarit(titre: string, texte: string, lien: string, bouton: string, apres?: string, avant?: string) {
  return `
    <div style="font-family: Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 520px;">
      <p style="font-size: 17px; font-weight: 600;">${titre}</p>
      <p>${texte}</p>
      ${avant ?? ""}
      <p style="margin: 28px 0;">
        <a href="${lien}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 6px; text-decoration: none; font-weight: 600;">${bouton}</a>
      </p>
      ${apres ? `<p>${apres}</p>` : ""}
      <p style="font-size: 13px; color: #666;">
        Ce lien ne sert qu'une fois et expire au bout de 24 heures.
        Si tu n'es pas à l'origine de cette demande, ignore simplement cet email.
      </p>
      <p style="font-size: 13px; color: #666;">— WeFilmGood</p>
    </div>
  `;
}

/**
 * Envoie un lien de connexion à un compte existant. Ne fait rien si
 * l'adresse est inconnue : l'écran affiché reste le même dans les deux cas,
 * pour ne pas révéler qui est inscrit.
 */
export async function envoyerLienDeConnexion(email: string, next: string, envoyerA: string = email) {
  if (tropTot(envoyerA)) return;
  if (await visiteurTropActif(MAX_CONNEXIONS_PAR_HEURE, "connexion")) return;

  const admin = createAdminClient();
  if (!admin) {
    console.error("Lien magique : SUPABASE_SERVICE_ROLE_KEY manquante");
    return;
  }

  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data.properties?.hashed_token) return;

  // Selon sa version, Supabase peut créer le compte au passage si l'adresse
  // est inconnue. Se connecter ne doit jamais inscrire personne : on défait.
  const u = data.user;
  const vientDEtreCree = !u.last_sign_in_at && Date.now() - new Date(u.created_at).getTime() < 15_000;
  if (vientDEtreCree) {
    await admin.auth.admin.deleteUser(u.id);
    return;
  }

  await envoyerEmail({
    to: [{ email: envoyerA }],
    subject: "Ton lien de connexion à WeFilmGood",
    htmlContent: gabarit(
      "Bonjour,",
      "Voici ton lien pour te connecter à WeFilmGood.",
      await lienVers(data.properties.hashed_token, "magiclink", next),
      "Me connecter",
      undefined,
      MENTION_CGU + SANS_MOT_DE_PASSE_CONNEXION,
    ),
  });
}

/**
 * Crée le compte (sans mot de passe) et envoie le lien qui l'active.
 * Si l'adresse a déjà un compte, on envoie simplement un lien de connexion.
 * `donnees` part dans les métadonnées lues par le déclencheur qui crée le profil.
 */
export async function envoyerLienDInscription(
  email: string,
  nom: string,
  donnees: Record<string, string | string[]>,
  next: string,
): Promise<{ ok: true } | { ok: false; erreur: string }> {
  const admin = createAdminClient();
  if (!admin) {
    console.error("Lien magique : SUPABASE_SERVICE_ROLE_KEY manquante");
    return { ok: false, erreur: "L'inscription est momentanément indisponible." };
  }

  // Avant de créer le compte : au-delà du plafond, rien n'est créé.
  if (await visiteurTropActif(MAX_INSCRIPTIONS_PAR_HEURE, "inscription")) return { ok: true };

  if (await siteTropSollicite(admin)) {
    // Une adresse déjà inscrite reçoit quand même son lien de connexion.
    const { data: connue } = await admin.rpc("adresse_deja_utilisee", { p_email: email });
    if (connue) {
      await envoyerLienDeConnexion(email, next);
      return { ok: true };
    }
    return { ok: false, erreur: "L'inscription est momentanément indisponible." };
  }

  // Arrivé par le lien personnel d'un membre (/i/CODE) : le compte retient
  // qui l'a invité (0505).
  const invitant = await invitantDuVisiteur();

  const { data, error } = await admin.auth.admin.generateLink({
    type: "invite",
    email,
    options: {
      data: { ...(nom ? { full_name: nom } : {}), ...donnees, ...(invitant ? { invite_par: invitant } : {}) },
    },
  });

  if (error) {
    if (error.code === "email_exists" || /already (been )?registered|already exists/i.test(error.message)) {
      await envoyerLienDeConnexion(email, next);
      return { ok: true };
    }
    if (/valid.*email|email.*invalid/i.test(error.message)) {
      return { ok: false, erreur: "Cette adresse email n'est pas valide." };
    }
    console.error("Lien magique : échec de l'inscription", error.message);
    return { ok: false, erreur: "L'inscription a échoué. Réessaie dans un instant." };
  }

  if (tropTot(email)) return { ok: true };

  await envoyerEmail({
    to: [{ email, name: nom || undefined }],
    subject: "Bienvenue sur WeFilmGood — active ton profil",
    htmlContent: gabarit(
      nom ? `Bonjour ${echapper(nom)},` : "Bonjour,",
      "Bienvenue sur WeFilmGood ! Il ne reste qu'un clic pour activer ton profil.",
      await lienVers(data.properties.hashed_token, "invite", next),
      "Activer mon profil",
      undefined,
      MENTION_CGU + SANS_MOT_DE_PASSE_ACTIVATION,
    ),
  });

  return { ok: true };
}


/**
 * Invitation d'un talent sur un projet (20/10/2026, Sarah). Première étape :
 * le compte et le lien. Une adresse inconnue reçoit un compte vide (comme les
 * profils en attente) ; une adresse connue, un lien de connexion. Rien n'est
 * envoyé ici : l'appelant crée d'abord la ligne de l'invitation, dont
 * l'identifiant part dans le lien.
 */
export async function preparerInvitation(
  email: string,
): Promise<{ ok: true; profileId: string; tokenHash: string; nouveau: boolean } | { ok: false; erreur: string }> {
  const admin = createAdminClient();
  if (!admin) {
    console.error("Lien magique : SUPABASE_SERVICE_ROLE_KEY manquante");
    return { ok: false, erreur: "L'invitation est momentanément indisponible." };
  }
  let nouveau = true;
  let { data, error } = await admin.auth.admin.generateLink({
    type: "invite",
    email,
    options: { data: { imported_from: "invitation_projet" } },
  });
  if (error) {
    if (error.code === "email_exists" || /already (been )?registered|already exists/i.test(error.message)) {
      nouveau = false;
      ({ data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email }));
    }
    if (error) {
      if (/valid.*email|email.*invalid/i.test(error.message)) return { ok: false, erreur: "Cette adresse email n'est pas valide." };
      console.error("Lien magique : échec de l'invitation", error.message);
      return { ok: false, erreur: "L'invitation a échoué. Réessaie dans un instant." };
    }
  }
  if (!data?.properties?.hashed_token || !data.user) return { ok: false, erreur: "L'invitation a échoué. Réessaie dans un instant." };
  return { ok: true, profileId: data.user.id, tokenHash: data.properties.hashed_token, nouveau };
}

/** L'email d'invitation : le texte de WFG 1 (Sarah, 20/10/2026), orthographe corrigée. */
export async function envoyerInvitationEquipe(p: {
  email: string;
  prenom: string | null;
  titreProjet: string;
  porteur: string;
  metier: string;
  tokenHash: string;
  nouveau: boolean;
  ligneId: string;
  /** L'adresse du porteur : « Répondre » dans la boîte du talent lui écrit. */
  reponse?: string | null;
}): Promise<boolean> {
  const lien = await lienVers(p.tokenHash, p.nouveau ? "invite" : "magiclink", `/invitation/${p.ligneId}`);
  const metier = p.metier.charAt(0).toLowerCase() + p.metier.slice(1);
  return envoyerEmail({
    to: [{ email: p.email, name: p.prenom ?? undefined }],
    subject: `Connais-tu le projet « ${p.titreProjet} » ?`,
    htmlContent: gabarit(
      p.prenom ? `Bonjour ${echapper(p.prenom)},` : "Bonjour,",
      `Connais-tu le projet « ${echapper(p.titreProjet)} » de ${echapper(p.porteur)} ?<br><br>` +
        `Ce projet est maintenant sur WeFilmGood, et nous t'invitons à le rejoindre afin de t'identifier en tant que ${echapper(metier)} du projet.<br><br>` +
        "Tu peux t'inscrire en cliquant sur le lien magique suivant, valable 24h. Tu n'auras plus besoin de te reconnecter.",
      lien,
      "Rejoindre le projet",
      "Tu es attendu !",
    ),
    replyTo: p.reponse ? { email: p.reponse, name: p.porteur } : undefined,
  });
}

/**
 * La carte postale (03/12/2026, Sarah) : le porteur envoie le lien de
 * partage de son projet à un destinataire, avec un mot personnel s'il le
 * veut. « Répondre » écrit au porteur. Texte validé par Sarah le 03/12.
 */
export async function envoyerCartePartage(p: {
  email: string;
  prenom: string;
  titreProjet: string;
  porteur: string;
  mot: string | null;
  lien: string;
  /** L'adresse durable de l'image du projet (…/p/code/image), s'il en a une. */
  image: string | null;
  reponse: string | null;
}): Promise<boolean> {
  const mot = p.mot ? echapper(p.mot).replace(/\r?\n/g, "<br>") : "";
  return envoyerEmail({
    to: [{ email: p.email, name: p.prenom }],
    subject: `${p.porteur} te présente son projet « ${p.titreProjet} »`,
    htmlContent: `
    <div style="font-family: Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 520px;">
      <p style="font-size: 17px; font-weight: 600;">Bonjour ${echapper(p.prenom)},</p>
      <p>${echapper(p.porteur)} t'invite à découvrir son projet « ${echapper(p.titreProjet)} » sur WeFilmGood.</p>
      ${mot ? `<p>Son message :</p><p style="margin: 0 0 0 4px; padding: 4px 0 4px 14px; border-left: 3px solid #DA2C25; font-style: italic;">« ${mot} »</p>` : ""}
      ${p.image ? `<p style="margin: 24px 0 0;"><a href="${p.lien}"><img src="${p.image}" alt="${echapper(p.titreProjet)}" width="520" style="display: block; width: 100%; max-width: 520px; height: auto; border: 8px solid #fff; border-radius: 6px; box-shadow: 0 2px 10px rgba(0,0,0,.18); box-sizing: border-box;"></a></p>` : ""}
      <p style="margin: 28px 0;">
        <a href="${p.lien}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 6px; text-decoration: none; font-weight: 600;">Découvrir le projet</a>
      </p>
      ${p.reponse ? "<p>Pour lui répondre, réponds simplement à cet email.</p>" : ""}
      <p style="font-size: 13px; color: #666;">— WeFilmGood</p>
    </div>
  `,
    replyTo: p.reponse ? { email: p.reponse, name: p.porteur } : undefined,
  });
}
