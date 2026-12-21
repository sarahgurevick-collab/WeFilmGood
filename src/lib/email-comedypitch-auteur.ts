import "server-only";
import { echapper, envoyerEmail } from "@/lib/brevo";
import { createAdminClient } from "@/lib/supabase/admin";
import { SITE } from "@/lib/adresse-du-site";

/**
 * Prévient l'auteur qu'un ComedyPitch vient d'être mis en ligne sur l'un de
 * ses personnages (21/12, Sarah : « Avec un email »). Jusque-là l'annonce
 * n'existait que sur sa fiche projet (12/11), qu'un auteur sans adhésion ne
 * vient pas lire.
 *
 * Fin de l'email (remerciement, signature) écrite par Sarah le 21/12.
 *
 * TEXTE EN ATTENTE DE VALIDATION PAR SARAH : tant que
 * COMEDYPITCH_AUTEUR_EMAIL n'est pas à « oui » dans .env.local, rien n'est
 * envoyé.
 *
 * Deux versions : l'auteur adhérent va regarder la vidéo ; l'auteur sans
 * adhésion apprend qu'elle existe et va vers la page Adhésion (la vidéo lui
 * est fermée, voir src/lib/comedypitch.ts).
 */
export async function prevenirAuteurComedyPitch(depotId: string) {
  if (process.env.COMEDYPITCH_AUTEUR_EMAIL !== "oui") return;

  const admin = createAdminClient();
  if (!admin) return;

  const { data: depot } = await admin
    .from("videopitch_depots")
    .select("project_id, personnage_id, deposant_id")
    .eq("id", depotId)
    .maybeSingle<{ project_id: string; personnage_id: string; deposant_id: string }>();
  if (!depot) return;

  const [{ data: projet }, { data: personnage }, { data: comedien }] = await Promise.all([
    admin
      .from("projects")
      .select("title, owner_id, owner:profiles!projects_owner_id_fkey(first_name, full_name)")
      .eq("id", depot.project_id)
      .maybeSingle<{ title: string; owner_id: string; owner: { first_name: string | null; full_name: string | null } | null }>(),
    admin.from("characters").select("name").eq("id", depot.personnage_id).maybeSingle<{ name: string }>(),
    admin.from("profiles").select("first_name, full_name").eq("id", depot.deposant_id).maybeSingle<{ first_name: string | null; full_name: string | null }>(),
  ]);
  // Le comédien qui joue son propre personnage n'a pas à être prévenu.
  if (!projet || !personnage || projet.owner_id === depot.deposant_id) return;

  const [{ data: compte }, { data: adherent }] = await Promise.all([
    admin.auth.admin.getUserById(projet.owner_id),
    admin.rpc("a_une_adhesion_active", { p_profile_id: projet.owner_id }),
  ]);
  const email = compte.user?.email;
  if (!email) return;

  const premier = (p: { first_name: string | null; full_name: string | null } | null) =>
    p?.first_name?.trim() || p?.full_name?.trim().split(/\s+/)[0] || "";
  const prenom = premier(projet.owner);
  // Prénom seul du comédien, comme sous sa vidéo (Sarah, 12/11).
  const qui = premier(comedien) || "Un comédien";
  const bouton = (href: string, texte: string) =>
    `<p style="margin: 28px 0;"><a href="${href}" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 999px; text-decoration: none; font-weight: 600;">${texte}</a></p>`;

  await envoyerEmail({
    to: [{ email }],
    subject: `${qui} a déposé un ComedyPitch pour ton personnage ${personnage.name}`,
    htmlContent: `
    <div style="font-family: Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 520px;">
      <p style="font-size: 17px; font-weight: 600;">Bonjour${prenom ? ` ${echapper(prenom)}` : ""},</p>
      <p>${echapper(qui)} a déposé un ComedyPitch pour ton personnage ${echapper(personnage.name)}, dans « ${echapper(projet.title)} ».</p>
      ${
        adherent === true
          ? bouton(`${SITE}/projet/${depot.project_id}?personnage=${depot.personnage_id}#personnages`, "Le regarder")
          : `<p>Ton adhésion doit être active pour le regarder.</p>${bouton(`${SITE}/adhesion`, "Active ton adhésion")}`
      }
      <p>Nous te remercions pour ton soutien. Ton adhésion à WeFilmGood, plateforme de la Maison des Scénaristes, contribue au développement du site et des actions en festival, toujours gratuites depuis sa création en 2012.</p>
      <p>Sarah et Nicolas,<br>cofondateurs</p>
    </div>`,
  });
}
