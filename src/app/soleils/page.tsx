import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import EtoileSpark from "@/components/EtoileSpark";
import { prendreSoleilAvecAvoir } from "./actions";
import boite from "./boite.module.css";
import formStyles from "@/components/form.module.css";
import { euros } from "@/lib/euros";
import profilStyles from "@/app/profil/profil.module.css";
import recap from "@/app/favoris/recap.module.css";
import { adhesionEnCours, phraseAdhesion } from "@/lib/adhesion-en-cours";
import { avoirDisponible, avoirOuvert, SOLEIL_AVOIR_CENTIMES } from "@/lib/avoir-depot";
import { soleilsRestants } from "@/lib/gravity-textes";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mes soleils — WeFilmGood" };

/**
 * « Mes soleils » (11/12/2026, Sarah) : la page du bouton soleil de la barre.
 * Elle reprend le récapitulatif qui ouvrait « Mes favoris » (02/12 : soleils,
 * adhésion, Pack Soleils, factures — mêmes comptes, mêmes mots) et porte
 * l'avoir du dépôt avec « Prendre 1 soleil » : le soleil se prend ici, loin
 * du dépôt, pour qu'il serve avant le dépôt suivant. « Mes favoris » ne garde
 * que les projets.
 */
export default async function MesSoleilsPage({ searchParams }: { searchParams: Promise<{ avoir?: string }> }) {
  const { avoir: avoirPris } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/soleils");

  const [{ data: adherent }, { data: estAdmin }] = await Promise.all([
    supabase.rpc("a_une_adhesion_active", { p_profile_id: user.id }),
    supabase.rpc("is_admin"),
  ]);
  const [{ data: jour }, { data: pack }, adhesion, { count: factures }, avoir] = await Promise.all([
    adherent === true ? supabase.rpc("gravity_du_jour_disponible") : Promise.resolve({ data: false }),
    supabase.rpc("soleils_pack_restants"),
    adherent === true ? adhesionEnCours(supabase, user.id) : Promise.resolve(null),
    // « Mes factures » seulement pour qui en a : l'achat d'un Pack n'en émet pas.
    supabase.from("membership_invoices").select("id", { count: "exact", head: true }),
    adherent === true && avoirOuvert(estAdmin === true) ? avoirDisponible(supabase, user.id) : Promise.resolve(null),
  ]);
  // Le dernier mois : la phrase de renouvellement (validée par Sarah le 02/12).
  const aRenouveler = adhesion?.fin && adhesion.joursRestants !== null && adhesion.joursRestants <= 31;
  const restePack = typeof pack === "number" ? pack : 0;
  const peutCagnotter = !!avoir && avoir.amount_cents >= SOLEIL_AVOIR_CENTIMES;

  return (
    <PageShell title="Mes soleils" connecte>
      <section className={recap.bloc}>
        {/* Le soleil animé, le nombre sur son disque (11/12, Sarah : « reprendre cette animation
            avec un gros 3 dedans » — le modèle Spark, déjà sur le site). Il brille sur
            place, sans tourner (« faire briller le soleil sans qu'il se déplace »). */}
        <EtoileSpark
          nombre={(jour === true ? 1 : 0) + restePack}
          taille={132}
          soleil
          brille
        />
        <div className={recap.lignes}>
          {adhesion && (
            <p className={recap.fort}>
              {phraseAdhesion(adhesion)}.
            </p>
          )}
          {aRenouveler && (
            <p className={recap.renouveler}>
              Ton adhésion se termine le {adhesion!.fin}.{" "}
              <Link href="/adhesion">Renouvelle-la dès maintenant</Link> : tu ne perds aucun jour.
            </p>
          )}
          {/* Le détail du nombre écrit sur le soleil, en une phrase grise (11/12, Sarah :
              « Le soleil du jour disponible + 2 soleils dans ta cagnotte »). */}
          {adherent === true && jour === true && restePack > 0 ? (
            <p>
              Le soleil du jour disponible + {restePack} {restePack > 1 ? "soleils" : "soleil"} dans ta cagnotte
            </p>
          ) : (
            <>
              {adherent === true && <p>{jour === true ? "Soleil du jour disponible" : "Soleil du jour utilisé"}</p>}
              {restePack > 0 && <p>{soleilsRestants(restePack)}</p>}
            </>
          )}
          <p className={recap.liens}>
            <Link href="/adhesion#pack-soleils">Pack Soleils</Link>
            {(factures ?? 0) > 0 && <Link href="/profil/parametres">Mes factures</Link>}
            <Link href="/adhesion">Adhésion</Link>
          </p>
        </div>
      </section>
      {/* L'avoir du dépôt (textes validés le 10/12) : le soleil se prend ici. */}
      {avoirPris === "soleils" && <p className={profilStyles.ok} style={{ marginTop: 24 }}>1 soleil a été ajouté.</p>}
      {avoir && (
        <p className={formStyles.hint} style={{ marginTop: 24 }}>
          Tu as {euros(avoir.amount_cents / 100)} € d&apos;avoir à utiliser sur ton prochain dépôt ou à convertir en{" "}
          {avoir.amount_cents >= 2 * SOLEIL_AVOIR_CENTIMES ? "soleils" : "soleil"}.
          {avoir.expire_le
            ? ` Valable jusqu'au ${new Date(avoir.expire_le).toLocaleDateString("fr-FR", {
                timeZone: "Europe/Paris",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}.`
            : ""}
        </p>
      )}
      {/* Le bouton jaune, et non le rouge des boutons d'action : ici on met de côté. */}
      {peutCagnotter && (
        <form action={prendreSoleilAvecAvoir} style={{ marginTop: 16 }}>
          <button type="submit" className={boite.bouton}>
            Je cagnotte 1 soleil
          </button>
        </form>
      )}
    </PageShell>
  );
}
