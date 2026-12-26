"use client";

import { useState, useTransition } from "react";
import EtoileSpark from "@/components/EtoileSpark";
import { voterCineCrush } from "./actions";
import styles from "./vote.module.css";

/**
 * L'étoile rouge du CinéFan (17/12/2026, Sarah : « L'étoile rouge ») : un
 * clic la donne au projet de la semaine, un second la reprend. Le nombre
 * n'est jamais montré ici : « les votes seraient masqués ».
 */
export default function VoteEtoile({
  cinecrushId,
  depart,
}: {
  /** null : l'exemple de l'administration, rien n'est enregistré. */
  cinecrushId: string | null;
  depart: boolean;
}) {
  const [donnee, setDonnee] = useState(depart);
  const [vague, setVague] = useState(0);
  const [rate, setRate] = useState(false);
  const [enCours, lancer] = useTransition();

  const basculer = () => {
    const oui = !donnee;
    setDonnee(oui);
    setRate(false);
    if (oui) setVague((v) => v + 1);
    if (!cinecrushId) return;
    lancer(async () => {
      const fait = await voterCineCrush(cinecrushId, oui).catch(() => false);
      if (!fait) {
        setDonnee(!oui);
        setRate(true);
      }
    });
  };

  return (
    <div className={styles.vote}>
      <button type="button" className={styles.voter} aria-pressed={donnee} disabled={enCours} onClick={basculer}>
        {/* Avant le vote, les rayons ondulent doucement, sans fin, pour inviter
            au clic (26/12, Sarah : « je pensais que cela était animé ? »). */}
        <EtoileSpark nombre={0} signe={donnee ? "✓" : ""} taille={112} vague={vague} scintille={!donnee} />
        <span>{donnee ? "A voté" : "Voter"}</span>
      </button>
      {rate && (
        <p className={styles.rate} role="alert">
          Ton vote n’a pas été enregistré. Réessaie.
        </p>
      )}
    </div>
  );
}
