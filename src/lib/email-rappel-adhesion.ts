import "server-only";
import { echapper, envoyerEmail } from "@/lib/brevo";
import { estAdresseFictive } from "@/lib/sans-adresse";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Rappel avant la fin de l'adhésion (10/12/2026, Sarah : « Oui, ajoute-le »).
 * L'adhésion ne se renouvelle pas toute seule : 15 jours avant sa fin,
 * l'adhérent reçoit un email, une seule fois par adhésion
 * (memberships.rappel_fin_envoye_le, 0403). Appelé chaque heure par le
 * rattrapage HelloAsso.
 *
 * Texte de Sarah (10/12) pour le paragraphe du renouvellement et celui sur
 * les actions en Festival. Tant que RAPPEL_ADHESION_EMAIL
 * n'est pas à « oui » dans .env.local, rien n'est envoyé.
 *
 * Pas de rappel si le membre a déjà renouvelé (une autre adhésion active
 * finit plus tard), s'il a quitté la plateforme, ou pour une adhésion d'essai.
 */
const JOURS_AVANT = 15;

export async function envoyerRappelsFinAdhesion() {
  if (process.env.RAPPEL_ADHESION_EMAIL !== "oui") return { eteint: true, envoyes: 0 };

  const admin = createAdminClient();
  if (!admin) return { eteint: false, envoyes: 0 };

  const maintenant = new Date();
  const limite = new Date(maintenant.getTime() + JOURS_AVANT * 24 * 3600 * 1000);

  const { data: aPrevenir } = await admin
    .from("memberships")
    .select("id, profile_id, expires_at")
    .eq("status", "active")
    .is("rappel_fin_envoye_le", null)
    .or("payment_provider.is.null,payment_provider.neq.test")
    .gt("expires_at", maintenant.toISOString())
    .lte("expires_at", limite.toISOString())
    .returns<{ id: string; profile_id: string; expires_at: string }[]>();

  let envoyes = 0;
  for (const m of aPrevenir ?? []) {
    const { count: renouvelee } = await admin
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", m.profile_id)
      .eq("status", "active")
      .gt("expires_at", m.expires_at);

    const { data: profil } = await admin
      .from("profiles")
      .select("full_name, departed_at")
      .eq("id", m.profile_id)
      .maybeSingle<{ full_name: string | null; departed_at: string | null }>();

    // Marqué même sans envoi : on ne revient pas dessus chaque heure.
    const marquer = () =>
      admin.from("memberships").update({ rappel_fin_envoye_le: new Date().toISOString() }).eq("id", m.id);

    if ((renouvelee ?? 0) > 0 || !profil || profil.departed_at) {
      await marquer();
      continue;
    }

    const { data: compte } = await admin.auth.admin.getUserById(m.profile_id);
    const email = compte.user?.email;
    if (!email || estAdresseFictive(email)) {
      await marquer();
      continue;
    }

    const prenom = profil.full_name?.trim().split(/\s+/)[0] ?? "";
    const fin = new Date(m.expires_at).toLocaleDateString("fr-FR", {
      timeZone: "Europe/Paris",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://app.wefilmgood.com";

    const ok = await envoyerEmail({
      to: [{ email }],
      subject: `Ton adhésion WeFilmGood se termine le ${fin}`,
      htmlContent: `
    <div style="font-family: Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 520px;">
      <p style="font-size: 17px; font-weight: 600;">Bonjour${prenom ? ` ${echapper(prenom)}` : ""},</p>
      <p>Ton adhésion à WeFilmGood se termine le ${fin}. Elle ne se renouvelle pas toute seule.</p>
      <p>Pour garder l'accès à ton soleil du jour, ta messagerie et aux différents Matchs organisés par la Maison des Scénaristes, tu peux la renouveler dès maintenant. Tu ne perds aucun jour : la nouvelle année commence à la fin de celle-ci.</p>
      <p>Ton adhésion est importante pour aider les actions de la Maison des Scénaristes envers les Talents ainsi que la gestion de sa plateforme.</p>
      <p style="margin: 28px 0;">
        <a href="${site}/adhesion" style="background: #DA2C25; color: #fff; padding: 12px 22px; border-radius: 999px; text-decoration: none; font-weight: 600;">Renouveler mon adhésion</a>
      </p>
      <p>Sans adhésion, tes projets restent visibles sur WeFilmGood.</p>
      <p style="font-size: 13px; color: #666;">— WeFilmGood</p>
    </div>`,
    });
    if (ok) {
      await marquer();
      envoyes++;
    }
  }
  return { eteint: false, envoyes };
}
