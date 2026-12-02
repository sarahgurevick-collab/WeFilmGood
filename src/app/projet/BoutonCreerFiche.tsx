"use client";

import { useFormStatus } from "react-dom";
import formStyles from "@/components/form.module.css";

/**
 * « Créer ma fiche projet » : dès le clic, le bouton pâlit et ne répond
 * plus, le temps que la fiche et son image soient enregistrées. Le 02/12,
 * une auteure a créé huit fiches « Boss Daddy » en une minute.
 */
export default function BoutonCreerFiche() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={formStyles.submit}
      data-visite="creer-fiche"
      disabled={pending}
      aria-busy={pending}
      style={pending ? { opacity: 0.5, cursor: "wait" } : undefined}
    >
      Créer ma fiche projet
    </button>
  );
}
