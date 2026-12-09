import Link from "next/link";
import { redirect } from "next/navigation";
import FeuArtifice from "@/components/FeuArtifice";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import styles from "@/app/adhesion/retour/retour.module.css";
import { verifierDemandeLecture } from "@/lib/lecture-paiement";
import { createClient } from "@/lib/supabase/server";
import AvoirDepotBloc from "@/components/AvoirDepotBloc";
import { SOLEILS_PAR_AVOIR, avoirDisponible, avoirOuvert } from "@/lib/avoir-depot";

/**
 * Le retour de HelloAsso après le paiement des 50 € de la lecture. On ne
 * croit pas l'adresse (n'importe qui peut la taper) : on relit le
 * paiement chez HelloAsso, comme pour l'adhésion.
 */
export default async function RetourLecturePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ demande?: string; erreur?: string; avoir?: string }>;
}) {
  const { id } = await params;
  const { demande, erreur, avoir: avoirPris } = await searchParams;
  const documents = `/projet/${id}/documents`;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/connexion?next=${documents}`);
  if (!demande) redirect(documents);

  // La règle d'accès ne laisse voir que ses propres demandes.
  const { data: d } = await supabase
    .from("lecture_demandes")
    .select("id, projects(title)")
    .eq("id", demande)
    .eq("project_id", id)
    .maybeSingle();
  if (!d) redirect(documents);
  const titre = (d.projects as { title?: string } | null)?.title;

  let etat: "payee" | "en_attente" | "introuvable" = "en_attente";
  try {
    etat = await verifierDemandeLecture(d.id);
  } catch (e) {
    console.error("retour HelloAsso (lecture)", e);
  }

  if (etat === "payee") {
    // L'avoir que ce dépôt vient de donner à l'adhérent (09/12, Sarah ; 0388).
    const [{ data: adherent }, { data: estAdmin }] = await Promise.all([
      supabase.rpc("a_une_adhesion_active", { p_profile_id: user.id }),
      supabase.rpc("is_admin"),
    ]);
    const avoir =
      adherent === true && avoirOuvert(estAdmin === true) ? await avoirDisponible(supabase, user.id) : null;
    return (
      <PageShell theme="clair" connecte>
        <section className={styles.bravo}>
          <div className={styles.pastille}>
            <FeuArtifice />
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </div>
          <p className={styles.eyebrow}>Lecture</p>
          <h1 className={styles.titre}>
            Merci, ton projet est <span className={styles.rouge}>envoyé</span>
          </h1>
          <p className={styles.texte}>
            Ton paiement est bien reçu.{titre ? ` « ${titre} » ` : " Ton projet "}
            va être confié à un lecteur.
          </p>
          <Link href={`/projet/${id}`} className={formStyles.submit} style={{ alignSelf: "center" }}>
            Voir ma fiche
          </Link>
          {avoirPris === "soleils" && (
            <p className={styles.texte}>{SOLEILS_PAR_AVOIR} soleils ont été ajoutés.</p>
          )}
          {avoir && <AvoirDepotBloc avoir={avoir} projectId={id} demande={d.id} centre />}
        </section>
      </PageShell>
    );
  }

  return (
    <PageShell eyebrow="Lecture" title="Paiement en cours de vérification" theme="clair" connecte>
      {erreur ? (
        <p className={formStyles.hint}>
          Le paiement n&apos;a pas abouti. Rien n&apos;a été débité. Tu peux réessayer depuis
          l&apos;onglet « Documents » de ta fiche.
        </p>
      ) : (
        <p className={formStyles.hint}>
          HelloAsso ne nous a pas encore confirmé ton paiement. Cela prend parfois quelques
          minutes : ton projet sera envoyé à la lecture tout seul.
        </p>
      )}
      <p className={formStyles.linkRow} style={{ marginTop: 24 }}>
        <Link href={documents}>Retour aux documents</Link>
      </p>
    </PageShell>
  );
}
