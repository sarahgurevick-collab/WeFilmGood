"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import blocs from "@/app/projet/blocs.module.css";
import { retirerPhotoMoodboard } from "./actions";

/** La croix × d'une photo du Moodboard, sur « Mes projets » : la photo part, on reste sur la page. */
export default function RetirerPhoto({ projectId, fileId }: { projectId: string; fileId: string }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  return (
    <button
      type="button"
      className={blocs.retirerCroix}
      aria-label="Retirer cette photo"
      disabled={enCours}
      onClick={() =>
        demarrer(async () => {
          await retirerPhotoMoodboard(projectId, fileId);
          router.refresh();
        })
      }
    >
      ×
    </button>
  );
}
