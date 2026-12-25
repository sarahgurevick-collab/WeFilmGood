"use client";

import { useState, useTransition } from "react";
import { noterAdresseRefusee } from "./actions";

/**
 * La note et la case « retrouvé » d'une adresse refusée : la note s'enregistre
 * en quittant le champ, la case dès qu'on la coche.
 */
export default function NoteRefusee({
  profileId,
  nom,
  note: noteDeDepart,
  retrouve: retrouveDeDepart,
}: {
  profileId: string;
  nom: string;
  note: string;
  retrouve: boolean;
}) {
  const [note, setNote] = useState(noteDeDepart);
  const [retrouve, setRetrouve] = useState(retrouveDeDepart);
  const [enCours, demarrer] = useTransition();

  const enregistrer = (n: string, r: boolean) => demarrer(() => noterAdresseRefusee(profileId, n, r));

  return (
    <>
      <td>
        <input
          type="text"
          value={note}
          maxLength={500}
          aria-label={`Note : ${nom}`}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => note !== noteDeDepart && enregistrer(note, retrouve)}
          style={{
            width: "100%",
            font: "inherit",
            padding: "4px 6px",
            border: "1px solid var(--bordure-douce)",
            borderRadius: 4,
            background: "transparent",
            color: "inherit",
            opacity: enCours ? 0.5 : 1,
          }}
        />
      </td>
      <td>
        <input
          type="checkbox"
          checked={retrouve}
          aria-label={`Retrouvé : ${nom}`}
          onChange={(e) => {
            setRetrouve(e.target.checked);
            enregistrer(note, e.target.checked);
          }}
        />
      </td>
    </>
  );
}
