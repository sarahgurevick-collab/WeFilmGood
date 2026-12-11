import formStyles from "@/components/form.module.css";
import { euros } from "@/lib/euros";
import { SOLEIL_AVOIR_CENTIMES, type AvoirDepot } from "@/lib/avoir-depot";
import { prendreSoleilsAvecAvoir } from "@/app/projet/[id]/documents/actions";

/**
 * L'avoir du dépôt, dit à l'adhérent (09/12/2026) : ce qu'il a, jusqu'à
 * quand, et le bouton qui en échange 3,50 € contre 1 soleil (10/12). Sans geste de sa
 * part, l'avoir se déduit tout seul de son prochain dépôt.
 */
export default function AvoirDepotBloc({
  avoir,
  projectId,
  demande,
  centre = false,
  mesProjets = false,
}: {
  avoir: AvoirDepot;
  projectId: string;
  /** Sur la page de retour du paiement : la demande, pour y revenir. */
  demande?: string;
  centre?: boolean;
  /** Dans la ligne « Scénario » de Mes projets : on y revient après l'échange. */
  mesProjets?: boolean;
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
        Tu as {montant} € d&apos;avoir à utiliser sur ton prochain dépôt ou à convertir en{" "}
        {avoir.amount_cents >= 2 * SOLEIL_AVOIR_CENTIMES ? "soleils" : "soleil"}.
        {jusquAu ? ` Valable jusqu'au ${jusquAu}.` : ""}
      </p>
      {avoir.amount_cents >= SOLEIL_AVOIR_CENTIMES && (
      <form action={prendreSoleilsAvecAvoir} style={{ marginTop: 12 }}>
        <input type="hidden" name="project_id" value={projectId} />
        {mesProjets && <input type="hidden" name="retour" value="mes-projets" />}
        {demande && (
          <>
            <input type="hidden" name="retour" value="retour" />
            <input type="hidden" name="demande" value={demande} />
          </>
        )}
        <button type="submit" className={formStyles.submit}>
          Je cagnotte 1 soleil
        </button>
      </form>
      )}
    </div>
  );
}
