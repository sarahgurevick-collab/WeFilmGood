import Link from "next/link";
import formStyles from "./form.module.css";

/**
 * La case à cocher avant chaque paiement (11/12, Sarah) : accepter les CGUV
 * et renoncer au délai de rétractation de 14 jours (article 21). Le
 * navigateur refuse d'envoyer le formulaire tant qu'elle n'est pas cochée ;
 * le serveur le vérifie aussi.
 */
export default function CaseCguv({
  checked,
  onChange,
  style,
  requise = true,
}: {
  requise?: boolean;
  checked?: boolean;
  onChange?: (coche: boolean) => void;
  style?: React.CSSProperties;
}) {
  return (
    <label className={formStyles.checkline} style={{ textAlign: "left", ...style }}>
      <input
        type="checkbox"
        name="cguv"
        value="oui"
        required={requise}
        {...(onChange ? { checked: !!checked, onChange: (e) => onChange(e.target.checked) } : {})}
      />
      <span>
        J&apos;accepte les{" "}
        <Link href="/cguv" target="_blank">
          CGUV
        </Link>{" "}
        et je demande que mon achat commence tout de suite : je renonce à mon délai de rétractation de 14 jours.
      </span>
    </label>
  );
}
