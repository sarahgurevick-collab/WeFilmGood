"use client";

import { useEffect, useRef, useState } from "react";
import formStyles from "@/components/form.module.css";
import styles from "./bouton-enregistrer.module.css";

/**
 * « Enregistrer » avec ses deux coches (02/12/2026, Sarah : « j'ai peur
 * d'avoir oublié d'enregistrer la fiche […] deux coches qui me disent que
 * c'est ok », à la place de la flèche « inutile »).
 *
 * Les coches disent que ce qui est à l'écran est bien dans la base : après
 * un « Enregistrer » réussi, ou à l'ouverture d'une fiche déjà enregistrée.
 * Elles s'effacent dès qu'on retouche le texte, la note, le lecteur ou la
 * mise en forme : elles ne mentent jamais sur une modification en cours.
 */
export default function BoutonEnregistrer({
  action,
  enregistre,
}: {
  action: (formData: FormData) => void | Promise<void>;
  enregistre: boolean;
}) {
  const [ok, setOk] = useState(enregistre);
  const bouton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const form = bouton.current?.form;
    if (!form || !ok) return;
    const modifie = () => setOk(false);
    // Un bouton de mise en forme de l'éditeur (gras, surlignage…) modifie aussi le texte.
    const clic = (e: MouseEvent) => {
      const b = (e.target as HTMLElement | null)?.closest("button");
      if (b && b.type === "button" && !b.hasAttribute("data-ne-modifie-rien")) setOk(false);
    };
    const evenements = ["input", "change", "paste", "cut", "drop"] as const;
    evenements.forEach((n) => form.addEventListener(n, modifie));
    form.addEventListener("click", clic);
    return () => {
      evenements.forEach((n) => form.removeEventListener(n, modifie));
      form.removeEventListener("click", clic);
    };
  }, [ok]);

  return (
    <button
      ref={bouton}
      type="submit"
      formAction={action}
      formNoValidate
      className={`${formStyles.submit} ${ok ? styles.coches : styles.sansFleche}`}
      title={ok ? "Enregistré" : undefined}
    >
      Enregistrer
      {ok && <span className={styles.lecteurEcran}> : enregistré</span>}
    </button>
  );
}
