"use client";

import { useRef, useState } from "react";
import formStyles from "@/components/form.module.css";

/**
 * « Copier la fiche » (02/12/2026, Sarah : « j'ai besoin de copier-coller une
 * analyse pour l'envoyer par email […] juste en admin, fiche de lecture, cela
 * m'arrive ponctuellement »). Copie le texte tel qu'il est dans l'éditeur au
 * moment du clic, enregistré ou non, avec sa mise en forme (gras, titres)
 * pour un email, et en texte simple pour le reste.
 */
export default function BoutonCopierFiche() {
  const bouton = useRef<HTMLButtonElement>(null);
  const [etat, setEtat] = useState<"" | "copie" | "echec">("");

  const copier = async () => {
    const champ = bouton.current?.form?.querySelector<HTMLInputElement>('input[name="content"]');
    const html = champ?.value ?? "";
    // Le texte simple : un paragraphe par ligne.
    const boite = document.createElement("div");
    boite.innerHTML = html.replace(/<\/(p|h[1-6]|li|div)>/gi, "</$1>\n").replace(/<br\s*\/?>/gi, "\n");
    const texte = (boite.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([texte], { type: "text/plain" }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(texte);
      }
      setEtat("copie");
    } catch {
      setEtat("echec");
    }
    setTimeout(() => setEtat(""), 2500);
  };

  return (
    <button ref={bouton} type="button" data-ne-modifie-rien className={formStyles.submit} onClick={copier}>
      {etat === "copie" ? "Fiche copiée" : etat === "echec" ? "Copie impossible" : "Copier la fiche"}
    </button>
  );
}
