"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ADHESION_AU_MOIS } from "@/lib/adhesion-paiement";
import { cguvCochees, noterAcceptationCguv } from "@/lib/acceptation-cguv";
import { prixPackCentimes } from "@/lib/soleils-paiement";
import { creerIntention, echeancesMensuelles, modeHelloAsso, testeurPaiement } from "@/lib/helloasso";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * « Adhérer » : crée l'adhésion en attente, demande à HelloAsso une page
 * de paiement pour le bon montant, et y envoie le membre. L'adhésion ne
 * passe active qu'une fois le paiement relu chez HelloAsso.
 *
 * En mode test (compte sandbox), seule l'administration peut payer : un
 * membre ne doit pas pouvoir obtenir une vraie adhésion avec une fausse
 * carte.
 */
export async function adherer(formData: FormData) {
  const planSlug = formData.get("plan") as string;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/adhesion");
  // La case des CGUV (11/12) : sans elle, pas de paiement.
  if (!cguvCochees(formData)) redirect("/adhesion/choix");

  if (modeHelloAsso() === "sandbox") {
    const { data: estAdmin } = await supabase.rpc("is_admin");
    if (!estAdmin && !testeurPaiement(user.id)) redirect("/adhesion?paiement=bientot");
  }

  const admin = createAdminClient();
  if (!admin) redirect("/adhesion?paiement=erreur");

  const [{ data: plan }, { data: profil }] = await Promise.all([
    admin
      .from("membership_plans")
      .select("slug, label, price_cents, currency")
      .eq("slug", planSlug)
      .eq("is_active", true)
      .maybeSingle(),
    admin.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle(),
  ]);
  if (!plan || !plan.price_cents) redirect("/adhesion?paiement=erreur");

  const { data: adhesion, error } = await admin
    .from("memberships")
    .insert({
      profile_id: user.id,
      plan_slug: plan.slug,
      status: "en_attente_paiement",
      amount_cents: plan.price_cents,
      currency: plan.currency ?? "EUR",
      payment_provider: "helloasso",
    })
    .select("id")
    .single();
  if (error || !adhesion) redirect("/adhesion?paiement=erreur");
  await noterAcceptationCguv(admin, user.id, "adhesion", adhesion.id);

  const h = await headers();
  const hote = h.get("host") ?? "app.wefilmgood.com";
  const origine = `https://${hote}`;
  const retour = `${origine}/adhesion/retour?adhesion=${adhesion.id}`;

  let pageDePaiement: string;
  try {
    const intention = await creerIntention({
      montantCentimes: plan.price_cents,
      libelle: `Adhésion WeFilmGood — ${plan.label}`,
      retour,
      erreur: `${retour}&erreur=1`,
      annulation: `${origine}/adhesion`,
      payeur: { email: user.email!, prenom: profil?.first_name, nom: profil?.last_name },
      metadata: { adhesion: adhesion.id, profil: user.id },
      ...(plan.slug === ADHESION_AU_MOIS.slug
        ? {
            echeances: {
              premierCentimes: ADHESION_AU_MOIS.premierCentimes,
              suivantes: echeancesMensuelles(ADHESION_AU_MOIS.premierCentimes, ADHESION_AU_MOIS.suivantes),
            },
          }
        : {}),
    });
    await admin
      .from("memberships")
      .update({ payment_reference: String(intention.id), updated_at: new Date().toISOString() })
      .eq("id", adhesion.id);
    pageDePaiement = intention.redirectUrl;
  } catch (e) {
    console.error("HelloAsso : création du paiement", e);
    await admin.from("memberships").update({ status: "annulee" }).eq("id", adhesion.id);
    redirect("/adhesion?paiement=erreur");
  }
  redirect(pageDePaiement);
}

/**
 * « Acheter » un Pack Soleils (16/11/2026) : 5, 10 ou 20 soleils, au prix
 * adhérent ou non selon l'adhésion du moment. Les soleils sont ajoutés une
 * fois le paiement relu chez HelloAsso (lib/soleils-paiement).
 */
export async function acheterSoleils(formData: FormData) {
  const nombre = Number(formData.get("nombre"));
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/adhesion");
  // La case des CGUV (11/12) : sans elle, pas de paiement.
  if (!cguvCochees(formData)) redirect("/adhesion");

  if (modeHelloAsso() === "sandbox") {
    const { data: estAdmin } = await supabase.rpc("is_admin");
    if (!estAdmin && !testeurPaiement(user.id)) redirect("/adhesion?paiement=bientot");
  }

  const admin = createAdminClient();
  if (!admin) redirect("/adhesion?paiement=erreur");

  const [{ data: adherent }, { data: profil }] = await Promise.all([
    supabase.rpc("a_une_adhesion_active", { p_profile_id: user.id }),
    admin.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle(),
  ]);
  const prix = prixPackCentimes(nombre, adherent === true);
  if (!prix) redirect("/adhesion?paiement=erreur");

  const { data: achat, error } = await admin
    .from("soleils_achats")
    .insert({ profile_id: user.id, nombre, amount_cents: prix, adherent: adherent === true })
    .select("id")
    .single();
  if (error || !achat) redirect("/adhesion?paiement=erreur");
  await noterAcceptationCguv(admin, user.id, "soleils", achat.id);

  const h = await headers();
  const origine = `https://${h.get("host") ?? "app.wefilmgood.com"}`;
  const retour = `${origine}/adhesion/soleils?achat=${achat.id}`;

  let pageDePaiement: string;
  try {
    const intention = await creerIntention({
      montantCentimes: prix,
      libelle: `Pack ${nombre} soleils WeFilmGood`,
      retour,
      erreur: `${retour}&erreur=1`,
      annulation: `${origine}/adhesion`,
      payeur: { email: user.email!, prenom: profil?.first_name, nom: profil?.last_name },
      metadata: { soleils: achat.id, profil: user.id },
    });
    await admin.from("soleils_achats").update({ payment_reference: String(intention.id) }).eq("id", achat.id);
    pageDePaiement = intention.redirectUrl;
  } catch (e) {
    console.error("HelloAsso : achat de soleils", e);
    await admin.from("soleils_achats").update({ status: "annulee" }).eq("id", achat.id);
    redirect("/adhesion?paiement=erreur");
  }
  redirect(pageDePaiement);
}

/**
 * « Adhérer et prendre le pack » (06/12/2026, Sarah) : depuis la fiche
 * projet, un non-adhérent qui achète un Pack Soleils peut adhérer en même
 * temps et payer le pack au prix adhérent. Un seul paiement HelloAsso :
 * aujourd'hui 7 € + le pack, puis 11 prélèvements de 7 €. L'adhésion et
 * l'achat portent la même référence de paiement ; chacun est tenu pour
 * payé par sa vérification habituelle (7 € pour l'adhésion, le prix du
 * pack pour les soleils), toutes deux satisfaites par le premier paiement.
 */
export async function adhererEtAcheterSoleils(formData: FormData) {
  const nombre = Number(formData.get("nombre"));
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/adhesion");
  // La case des CGUV (11/12) : sans elle, pas de paiement.
  if (!cguvCochees(formData)) redirect("/adhesion");

  if (modeHelloAsso() === "sandbox") {
    const { data: estAdmin } = await supabase.rpc("is_admin");
    if (!estAdmin && !testeurPaiement(user.id)) redirect("/adhesion?paiement=bientot");
  }

  const admin = createAdminClient();
  if (!admin) redirect("/adhesion?paiement=erreur");

  const [{ data: plan }, { data: profil }] = await Promise.all([
    admin
      .from("membership_plans")
      .select("slug, label, price_cents, currency")
      .eq("slug", ADHESION_AU_MOIS.slug)
      .eq("is_active", true)
      .maybeSingle(),
    admin.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle(),
  ]);
  const prixPack = prixPackCentimes(nombre, true);
  if (!plan || !plan.price_cents || !prixPack) redirect("/adhesion?paiement=erreur");

  const { data: adhesion, error } = await admin
    .from("memberships")
    .insert({
      profile_id: user.id,
      plan_slug: plan.slug,
      status: "en_attente_paiement",
      amount_cents: plan.price_cents,
      currency: plan.currency ?? "EUR",
      payment_provider: "helloasso",
    })
    .select("id")
    .single();
  if (error || !adhesion) redirect("/adhesion?paiement=erreur");
  const { data: achat, error: errAchat } = await admin
    .from("soleils_achats")
    .insert({ profile_id: user.id, nombre, amount_cents: prixPack, adherent: true })
    .select("id")
    .single();
  if (errAchat || !achat) {
    await admin.from("memberships").update({ status: "annulee" }).eq("id", adhesion.id);
    redirect("/adhesion?paiement=erreur");
  }
  await noterAcceptationCguv(admin, user.id, "adhesion_soleils", adhesion.id);

  const h = await headers();
  const origine = `https://${h.get("host") ?? "app.wefilmgood.com"}`;
  const retour = `${origine}/adhesion/retour?adhesion=${adhesion.id}&achat=${achat.id}`;

  let pageDePaiement: string;
  try {
    const intention = await creerIntention({
      montantCentimes: plan.price_cents + prixPack,
      libelle: `Adhésion WeFilmGood — ${plan.label} + Pack ${nombre} soleils`,
      retour,
      erreur: `${retour}&erreur=1`,
      annulation: `${origine}/adhesion`,
      payeur: { email: user.email!, prenom: profil?.first_name, nom: profil?.last_name },
      metadata: { adhesion: adhesion.id, soleils: achat.id, profil: user.id },
      echeances: {
        premierCentimes: ADHESION_AU_MOIS.premierCentimes + prixPack,
        suivantes: echeancesMensuelles(ADHESION_AU_MOIS.premierCentimes, ADHESION_AU_MOIS.suivantes),
      },
    });
    const reference = String(intention.id);
    await Promise.all([
      admin.from("memberships").update({ payment_reference: reference, updated_at: new Date().toISOString() }).eq("id", adhesion.id),
      admin.from("soleils_achats").update({ payment_reference: reference }).eq("id", achat.id),
    ]);
    pageDePaiement = intention.redirectUrl;
  } catch (e) {
    console.error("HelloAsso : adhésion + pack", e);
    await Promise.all([
      admin.from("memberships").update({ status: "annulee" }).eq("id", adhesion.id),
      admin.from("soleils_achats").update({ status: "annulee" }).eq("id", achat.id),
    ]);
    redirect("/adhesion?paiement=erreur");
  }
  redirect(pageDePaiement);
}
