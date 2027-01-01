import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import Explication from "@/components/Explication";
import formStyles from "@/components/form.module.css";
import { createClient } from "@/lib/supabase/server";

export type EtatOuvertures = {
  ouverte: boolean;
  motif?: "ferme" | "plafond";
  comptee?: boolean;
  jour?: number;
  limite_jour?: number;
  semaine?: number;
  limite_semaine?: number;
  peut_demander?: boolean;
};

/** Le « ? » du plafond : la phrase de Sarah (01/01/2027), puis la protection du travail de l'auteur. */
export function PourquoiLePlafond() {
  return (
    <Explication repliee devant="Pourquoi une limite">
      <p>
        Nous ne pouvons pas laisser l&apos;ouverture de toutes les fiches personnages à cause des attaques de robots.
        C&apos;est une protection du travail des auteurs sur leurs personnages, face aux robots et aux IA.
      </p>
    </Explication>
  );
}

/**
 * La limite d'ouvertures est atteinte (01/01/2027, Sarah : « 10 ouvertures par
 * jour », « 50 dans la semaine », « laisser la possibilité de demander à avoir
 * 10 profils supplémentaires »). Rien du projet n'est envoyé.
 */
export default function PlafondAtteint({ etat, projetId }: { etat: EtatOuvertures; projetId: string }) {
  async function demander() {
    "use server";
    const supabase = await createClient();
    await supabase.rpc("demander_ouvertures");
    redirect(`/projet/${projetId}`);
  }
  const semainePleine = (etat.semaine ?? 0) >= (etat.limite_semaine ?? 50);
  return (
    <PageShell connecte title="Limite atteinte">
      <div style={{ maxWidth: 560, margin: "0 auto", display: "grid", gap: 18, justifyItems: "start" }}>
        {semainePleine ? (
          <p>Tu as ouvert {etat.semaine} nouvelles fiches cette semaine. Reviens lundi pour en ouvrir d&apos;autres.</p>
        ) : (
          <p>
            Tu as ouvert {etat.jour} nouvelles fiches aujourd&apos;hui. Reviens demain pour en ouvrir d&apos;autres, ou
            demande 10 fiches de plus.
          </p>
        )}
        {!semainePleine && etat.peut_demander && (
          <form action={demander}>
            <button type="submit" className={formStyles.submit}>
              Demander 10 fiches de plus
            </button>
          </form>
        )}
        <p style={{ opacity: 0.8 }}>Les fiches que tu as déjà ouvertes restent ouvertes.</p>
        <PourquoiLePlafond />
      </div>
    </PageShell>
  );
}
