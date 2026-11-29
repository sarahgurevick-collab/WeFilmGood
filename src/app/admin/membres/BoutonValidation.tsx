"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { basculerValidation } from "../profils/actions";
import adminStyles from "../admin.module.css";

/**
 * La colonne Validation (filtre « À valider »). Depuis le 29/11 la liste ne
 * montre que les profils en attente (avant, tous les nouveaux inscrits y
 * restaient, validés ou non, et le voyant disait « Validé » même pour ceux
 * qui attendaient). Un profil en attente a deux boutons : « Valider » ou
 * « Non valide » ; le choix enregistré, il quitte la liste. Un profil déjà
 * tranché garde le voyant qui bascule d'un état à l'autre. La couleur change
 * dès que la base a répondu (07/11 : la page est longue à recalculer).
 */
export default function BoutonValidation({ profileId, statut }: { profileId: string; statut: string | null }) {
  const [etat, setEtat] = useState(statut);
  const [enCours, demarrer] = useTransition();
  const router = useRouter();
  const style = enCours ? { opacity: 0.5, cursor: "wait" } : undefined;

  const choisir = (vers: "validee" | "refusee") =>
    demarrer(async () => {
      const nouveau = await basculerValidation(profileId, vers);
      if (nouveau) {
        setEtat(nouveau);
        router.refresh();
      }
    });

  if (etat !== "validee" && etat !== "refusee") {
    return (
      <span style={{ display: "inline-flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" disabled={enCours} className={adminStyles.voyantVert} style={style} onClick={() => choisir("validee")}>
          Valider
        </button>
        <button type="button" disabled={enCours} className={adminStyles.voyantRouge} style={style} onClick={() => choisir("refusee")}>
          Non valide
        </button>
      </span>
    );
  }

  const refusee = etat === "refusee";
  return (
    <button
      type="button"
      disabled={enCours}
      className={refusee ? adminStyles.voyantRouge : adminStyles.voyantVert}
      style={style}
      title={refusee ? "Référence écartée — cliquer pour la rétablir" : "Référence acceptée — cliquer pour l'écarter"}
      onClick={() => choisir(refusee ? "validee" : "refusee")}
    >
      {refusee ? "Non valide" : "Validé"}
    </button>
  );
}
