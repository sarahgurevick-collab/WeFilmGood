"use client";

import { useState, useTransition } from "react";
import { poserImageProposee } from "./actions";
import UneAutrePhoto from "./UneAutrePhoto";
import styles from "./photos.module.css";

/**
 * Les photos proposées d'un projet : un clic pose l'image. La ligne reste
 * en place jusqu'au prochain chargement de la page, pour voir que c'est
 * enregistré et pouvoir changer d'avis en cliquant sur une autre.
 */
export default function PhotosProposees({
  projectId,
  titre,
  photos,
}: {
  projectId: string;
  titre: string;
  photos: { id: number; url: string }[];
}) {
  const [posee, setPosee] = useState<number | null>(null);
  const [choisie, setChoisie] = useState<number | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  function poser(id: number) {
    if (enCours || id === posee) return;
    setChoisie(id);
    setErreur(null);
    demarrer(async () => {
      try {
        const echec = await poserImageProposee(projectId, id);
        if (echec) setErreur(echec);
        else setPosee(id);
      } catch {
        setErreur("L'image n'a pas pu être enregistrée. Réessaie dans un instant.");
      }
    });
  }

  return (
    <>
      <div className={styles.photos}>
        {photos.map((p, i) => {
          const attend = enCours && choisie === p.id;
          return (
            <button
              key={p.id}
              type="button"
              className={`${styles.photo} ${posee === p.id ? styles.posee : ""}`}
              onClick={() => poser(p.id)}
              disabled={enCours}
              aria-label={`Poser l'image ${i + 1} sur ${titre}`}
              aria-pressed={posee === p.id}
              title="Poser l'image"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" loading="lazy" />
              {(attend || posee === p.id) && (
                <span className={styles.etat}>{attend ? "Enregistrement…" : "Enregistré"}</span>
              )}
            </button>
          );
        })}
        <UneAutrePhoto projectId={projectId} titre={titre} />
      </div>
      {erreur && (
        <p role="alert" className={styles.erreur}>
          {erreur}
        </p>
      )}
    </>
  );
}
