"use client";

import { useState, useTransition } from "react";
import Explication from "@/components/Explication";
import { noterCineCrush } from "./actions";
import styles from "./semaine.module.css";

/**
 * La note du CinéFan (27/12/2026, maquette de Sarah : cinq étoiles, « 4/5 »,
 * un bouton qui valide). Le nombre de votes et la moyenne ne sont jamais
 * montrés ici : ils se révèlent à la fin du mois.
 */
export default function NoteEtoiles({
  cinecrushId,
  depart,
  avecFilm,
  verrouille = false,
  apresVote,
}: {
  /** null : l'exemple de l'administration, rien n'est enregistré. */
  cinecrushId: string | null;
  /** La note déjà donnée, sinon null. */
  depart: number | null;
  /** Un long métrage est offert cette semaine : le bouton le dit. */
  avecFilm: boolean;
  /** Le StoryPitch n'a pas encore été vu jusqu'au bout : pas de note (29/12/2026, Sarah). */
  verrouille?: boolean;
  apresVote?: () => void;
}) {
  const [note, setNote] = useState(depart ?? 0);
  const [validee, setValidee] = useState(depart);
  const [rate, setRate] = useState(false);
  const [enCours, lancer] = useTransition();

  const valider = () => {
    if (note < 1 || verrouille) return;
    setRate(false);
    if (!cinecrushId) {
      setValidee(note);
      return;
    }
    lancer(async () => {
      const fait = await noterCineCrush(cinecrushId, note).catch(() => false);
      if (fait) {
        setValidee(note);
        apresVote?.();
      } else setRate(true);
    });
  };

  // Deux cases de la barre au liseré doré (image de Sarah, 29/12/2026) :
  // la question et ses étoiles, puis le bouton du vote et sa phrase.
  return (
    <>
      <div className={styles.barreNote}>
        <span className={styles.noteQuestion}>Ton avis sur ce projet :</span>
        <span className={styles.barreEtoiles}>
          <span className={`${styles.etoiles} ${!verrouille && note === 0 ? styles.aVoter : ""}`} role="radiogroup" aria-label="Ton avis sur ce projet">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={note === n}
                aria-label={`${n}/5`}
                className={n <= note ? styles.etoilePleine : styles.etoileVide}
                disabled={verrouille}
                onClick={() => setNote(n)}
              >
                ★
              </button>
            ))}
          </span>
          {note > 0 && <span className={styles.noteNombre}>{note}/5</span>}
        </span>
      </div>
      <div className={styles.barreVote}>
        {validee !== null && note === validee ? (
          <span className={styles.aVotePastille}>✓ A voté</span>
        ) : (
          <button type="button" className={styles.valider} disabled={verrouille || enCours || note < 1} onClick={valider}>
            {/* Une note déjà validée a déjà ouvert le film : la changer ne le promet plus (30/12/2026, Sarah). */}
            {avecFilm && validee === null ? "Valide ton vote pour voir le film surprise" : "Valide ton vote"}
          </button>
        )}
        {verrouille ? (
          <p className={styles.noteSous}>Regarde le StoryPitch jusqu’au bout pour voter.</p>
        ) : (
          // Le « ? » dit qu'une note changée remplace la précédente (30/12/2026, Sarah : « Peut-être mentionner cela dans "?" »).
          <div className={styles.noteAide}>
            <Explication repliee devant="Révélation des votes en fin de mois · Par équité">
              <p>Seule la dernière note compte, il n’y a jamais deux votes pour un même membre.</p>
            </Explication>
          </div>
        )}
        {rate && (
          <p className={styles.rate} role="alert">
            Ton vote n’a pas été enregistré. Réessaie.
          </p>
        )}
      </div>
    </>
  );
}
