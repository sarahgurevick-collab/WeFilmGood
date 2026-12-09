import formStyles from "@/components/form.module.css";
import { euros } from "@/lib/euros";
import { SOLEILS_PAR_AVOIR, type AvoirDepot } from "@/lib/avoir-depot";
import { prendreSoleilsAvecAvoir } from "@/app/projet/[id]/documents/actions";

/**
 * L'avoir du dépôt, dit à l'adhérent (09/12/2026) : ce qu'il a, jusqu'à
 * quand, et le bouton qui l'échange contre 2 soleils. Sans geste de sa
 * part, l'avoir se déduit tout seul de son prochain dépôt.
 *
 * TEXTES EN ATTENTE DE VALIDATION PAR SARAH (voir lib/avoir-depot).
 */
export default function AvoirDepotBloc({
  avoir,
  projectId,
  demande,
  centre = false,
}: {
  avoir: AvoirDepot;
  projectId: string;
  /** Sur la page de retour du paiement : la demande, pour y revenir. */
  demande?: string;
  centre?: boolean;
}) {
  const montant = euros(avoir.amount_cents / 100);
  const jusquAu = avoir.expire_le
    ? new Date(avoir.expire_le).toLocaleDateString("fr-FR", {
        timeZone: "Europe/Paris",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;
  return (
    <div style={{ marginTop: 24, textAlign: centre ? "center" : undefined }}>
      <p className={formStyles.hint}>
        Tu as {montant} € d&apos;avoir : {montant} € de moins sur ton prochain dépôt, ou {SOLEILS_PAR_AVOIR} soleils
        tout de suite.{jusquAu ? ` Valable jusqu'au ${jusquAu}.` : ""}
      </p>
      <form action={prendreSoleilsAvecAvoir} style={{ marginTop: 12 }}>
        <input type="hidden" name="project_id" value={projectId} />
        {demande && (
          <>
            <input type="hidden" name="retour" value="retour" />
            <input type="hidden" name="demande" value={demande} />
          </>
        )}
        <button type="submit" className={formStyles.submit}>
          Prendre {SOLEILS_PAR_AVOIR} soleils
        </button>
      </form>
    </div>
  );
}
