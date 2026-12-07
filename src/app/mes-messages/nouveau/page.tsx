import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import BoutonAvion from "@/components/BoutonAvion";
import { ecrire } from "../actions";
import { createClient } from "@/lib/supabase/server";
import { clientProfils } from "@/lib/supabase/admin";

/**
 * Écrire à l'auteur d'un projet — dans l'onglet Messages, et non plus sur
 * la fiche projet (décision de Sarah, 26/09/2026) : la fiche n'a plus
 * qu'une enveloppe qui mène ici, le projet déjà indiqué (03/10).
 *
 * Depuis le 10/10 (Sarah), on écrit aussi à un talent depuis son profil,
 * sans projet : le message porte alors un objet, le titre de son projet le
 * plus souvent. Ce contact comptera comme un crédit quand les crédits
 * existeront.
 */
export default async function NouveauMessagePage({
  searchParams,
}: {
  searchParams: Promise<{ projet?: string; membre?: string; message?: string }>;
}) {
  const { projet: projectId, membre: membreId, message } = await searchParams;
  if (!projectId && !membreId) redirect("/mes-messages");
  const ici = projectId ? `/mes-messages/nouveau?projet=${projectId}` : `/mes-messages/nouveau?membre=${membreId}`;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/connexion?next=${encodeURIComponent(ici)}`);

  // Écrire demande une adhésion (02/10) ; l'administration passe.
  const [{ data: adherent }, { data: estAdmin }] = await Promise.all([
    supabase.rpc("a_une_adhesion_active", { p_profile_id: user.id }),
    supabase.rpc("is_admin"),
  ]);

  const { data: projet } = projectId
    ? await supabase
        .from("projects")
        .select("id, title, owner_id")
        .eq("id", projectId)
        .maybeSingle<{ id: string; title: string; owner_id: string }>()
    : { data: null };
  if (projectId && !projet) notFound();

  const destinataireId = projet?.owner_id ?? (membreId as string);
  // Soi-même : rien à s'écrire.
  if (destinataireId === user.id) redirect(projet ? `/projet/${projet.id}` : "/profil");
  // Sans adhésion : écrire à l'auteur d'un projet, ou à un talent, ouvert avec un soleil (16/11).
  const { data: ouvertParSoleil } = projet
    ? await supabase.rpc("projet_ouvert_par_soleil", { p_projet: projet.id })
    : await supabase.rpc("profil_ouvert_par_soleil", { p_membre: destinataireId });
  if (adherent !== true && estAdmin !== true && ouvertParSoleil !== true) redirect("/adhesion");
  // Écrire au porteur d'un projet demande de l'avoir ouvert avec un soleil
  // (12/11), ou d'être adhérent pendant sa semaine CinéCrush (15/11 : un
  // seul message tant qu'il n'a pas répondu — on retrouve alors son message
  // dans la conversation). La base décide (peut_ecrire_sur_projet, 0280).
  if (projet && estAdmin !== true) {
    const { data: droit } = await supabase.rpc("peut_ecrire_sur_projet", {
      p_project_id: projet.id,
      p_destinataire: destinataireId,
    });
    if (droit === "attendre") redirect(`/mes-messages/avec/${destinataireId}?projet=${projet.id}`);
    if (droit !== "oui") redirect(`/projet/${projet.id}`);
  }

  const { data: destinataire } = await clientProfils(supabase)
    .from("profiles")
    .select("id, first_name, full_name")
    .eq("id", destinataireId)
    .maybeSingle<{ id: string; first_name: string | null; full_name: string | null }>();
  if (!destinataire) notFound();

  // Messagerie fermée : pas d'écran d'écriture, on revient d'où l'on vient (l'enveloppe y est barrée).
  const { data: fermee } = await supabase.rpc("messagerie_fermee", { uid: destinataireId });
  if (fermee === true) redirect(projet ? `/projet/${projet.id}` : `/membres/${destinataireId}`);

  const prenom = destinataire.first_name ?? destinataire.full_name ?? (projet ? "l'auteur" : "ce membre");
  const titre = `Écrire à ${prenom}`;

  return (
    <PageShell eyebrow="Mes messages" title={titre} connecte nav="messages">
      {projet ? (
        <p className={formStyles.hint}>
          À propos de «{" "}
          <Link href={`/projet/${projet.id}`}>{projet.title}</Link> ». L&apos;auteur est prévenu
          par email et vient lire ton message sur la plateforme.
        </p>
      ) : (
        <p className={formStyles.hint}>
          {prenom} est prévenu·e par email et vient lire ton message sur la plateforme.
        </p>
      )}

      {message === "vide" && (
        <p className={formStyles.hint} style={{ color: "#b3261e" }}>
          Le message ne peut pas être vide.
        </p>
      )}
      {message === "objet" && (
        <p className={formStyles.hint} style={{ color: "#b3261e" }}>
          Indique l&apos;objet de ton message.
        </p>
      )}

      <form action={ecrire} className={formStyles.form} style={{ marginTop: 16 }}>
        <input type="hidden" name="project_id" value={projet?.id ?? ""} />
        <input type="hidden" name="recipient_id" value={destinataireId} />
        <input type="hidden" name="retour" value={projet ? "projet" : "membre"} />
        {!projet && (
          <label className={formStyles.field}>
            <span>Objet</span>
            <input type="text" name="objet" required maxLength={120} placeholder="Le titre de ton projet" autoFocus />
          </label>
        )}
        <label className={formStyles.field}>
          <span>Ton message</span>
          <textarea name="body" rows={6} required autoFocus={Boolean(projet)} />
        </label>
        {/* Le bouton se plie en avion et emporte le formulaire (07/12). */}
        <BoutonAvion />
      </form>
    </PageShell>
  );
}
