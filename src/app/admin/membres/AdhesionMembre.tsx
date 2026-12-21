"use client";

import { useState, useTransition } from "react";
import { changerAdhesion } from "./actions";

// Les formules payées en ligne, telles que le membre les a choisies.
const FORMULES_PAYEES: Record<string, string> = {
  mois_7: "7 € par mois",
  annee_75: "75 € par an",
  palier_50: "50 € par an",
};

/**
 * La colonne Adhésion : un menu, appliqué au changement (comme sur WFG 1).
 * Le choix reste affiché pendant l'enregistrement (16/11 : le menu retombait
 * sur « Aucune » alors que l'adhésion était bien posée).
 *
 * 21/12/2026 (Sarah) : le menu sert à OFFRIR une adhésion (geste commercial),
 * et il doit le dire, pour Nicolas : « 1 mois offert », « 1 an offert ». Une
 * adhésion payée par le membre s'affiche « payée », sans menu : le 21/12, un
 * choix fait dans ce menu avait fermé l'adhésion payée d'Iñaki Lartigue
 * (12 × 7 €) pour la remplacer par un mois offert.
 */
export default function AdhesionMembre({
  profileId,
  plan,
  offerte,
}: {
  profileId: string;
  plan: string | null;
  offerte: boolean;
}) {
  const venu = plan === "mois_7" || plan === "annee_75" ? plan : plan ? "autre" : "";
  const [choix, setChoix] = useState(venu);
  const [venuAvant, setVenuAvant] = useState(venu);
  const [, demarrer] = useTransition();

  // Quand la liste est rechargée, on reprend ce que dit le serveur.
  if (venu !== venuAvant) {
    setVenuAvant(venu);
    setChoix(venu);
  }

  if (plan && !offerte) {
    return (
      <span style={{ fontSize: 12, whiteSpace: "nowrap" }}>
        {FORMULES_PAYEES[plan] ?? plan} · payée
      </span>
    );
  }

  return (
    <select
      value={choix}
      onChange={(e) => {
        const valeur = e.currentTarget.value;
        if (valeur === "autre") return;
        setChoix(valeur);
        const donnees = new FormData();
        donnees.set("profile_id", profileId);
        donnees.set("plan_slug", valeur);
        demarrer(async () => {
          await changerAdhesion(donnees);
        });
      }}
      style={{ fontSize: 12, padding: "4px 6px" }}
    >
      <option value="">Aucune</option>
      <option value="mois_7">1 mois offert</option>
      <option value="annee_75">1 an offert</option>
      {venu === "autre" && (
        <option value="autre" disabled>
          {plan} offerte
        </option>
      )}
    </select>
  );
}
