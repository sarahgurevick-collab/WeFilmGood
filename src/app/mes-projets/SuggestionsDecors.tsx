"use client";

import { useState } from "react";
import Link from "next/link";
import type { Proposition } from "@/lib/lieux";
import { deciderProposition } from "@/app/lieux/actions";
import styles from "@/app/lieux/lieux.module.css";

/**
 * Sous la rubrique « Décors & lieux » (01/01/2027, Sarah) : la pastille
 * « 2 suggestions de décors », une carte par proposition avec « Valider sur
 * ma carte » et « Passer », les lieux déjà validés, puis ceux passés pour l'instant,
 * que l'auteur peut encore valider. « L'auteur reste
 * seul maître de ce qui s'affiche sur sa carte. »
 */
export default function SuggestionsDecors({ projectId, initiales }: { projectId: string; initiales: Proposition[] }) {
  const [liste, setListe] = useState(initiales);
  const attente = liste.filter((p) => p.statut === "propose");
  const valides = liste.filter((p) => p.statut === "valide");
  const passes = liste.filter((p) => p.statut === "refuse");

  const decider = async (id: string, statut: "valide" | "refuse") => {
    const avant = liste;
    setListe((l) => l.map((p) => (p.id === id ? { ...p, statut } : p)));
    const r = await deciderProposition(id, statut);
    if (!r.ok) setListe(avant);
  };

  const carte = (p: Proposition, boutons: React.ReactNode) => (
    <li key={p.id} className={styles.carte}>
      <div className={styles.photo}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.lieu.photo && <img src={p.lieu.photo} alt="" loading="lazy" />}
        <span className={styles.badge} data-origine={p.lieu.origine}>
          {p.lieu.badge}
        </span>
      </div>
      <div className={styles.corps}>
        <h3>{p.lieu.nom}</h3>
        <p className={styles.ville}>
          {p.lieu.ville}
          {p.lieu.proposePar ? ` · ${p.lieu.proposePar}` : ""}
        </p>
        <div className={styles.actions}>
          {boutons}
          <Link href={`/lieux/${p.lieu.id}`} className={styles.lien} target="_blank">
            Voir la fiche du lieu
          </Link>
        </div>
      </div>
    </li>
  );

  return (
    <div>
      {attente.length > 0 && (
        <>
          <span className={styles.pastille}>
            {attente.length} suggestion{attente.length > 1 ? "s" : ""} de décors
          </span>
          <ul className={styles.grille}>
            {attente.map((p) =>
              carte(
                p,
                <>
                  <button type="button" className={styles.bouton} onClick={() => decider(p.id, "valide")}>
                    Valider sur ma carte
                  </button>
                  <button type="button" className={styles.boutonDiscret} onClick={() => decider(p.id, "refuse")}>
                    Passer
                  </button>
                </>,
              ),
            )}
          </ul>
        </>
      )}
      {valides.length > 0 && (
        <>
          <p className={styles.sousTitre}>Sur ma fiche</p>
          <ul className={styles.grille}>
            {valides.map((p) =>
              carte(
                p,
                <button type="button" className={styles.boutonDiscret} onClick={() => decider(p.id, "refuse")}>
                  × Retirer
                </button>,
              ),
            )}
          </ul>
        </>
      )}
      {/* Un lieu passé n'est pas refusé pour de bon (01/01/2027, Sarah : « Il garde cette
          proposition qu'il a passée. Il peut l'accepter plus tard »). */}
      {passes.length > 0 && (
        <>
          <p className={styles.sousTitre}>Passés pour l&apos;instant</p>
          <ul className={styles.grille}>
            {passes.map((p) =>
              carte(
                p,
                <button type="button" className={styles.bouton} onClick={() => decider(p.id, "valide")}>
                  Valider sur ma carte
                </button>,
              ),
            )}
          </ul>
        </>
      )}
      <p className={styles.sousTitre}>
        <Link href={`/lieux?projet=${projectId}`}>Piocher dans la galerie</Link>
      </p>
    </div>
  );
}
