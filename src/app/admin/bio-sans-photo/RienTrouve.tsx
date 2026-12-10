"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import formStyles from "@/components/form.module.css";
import { noterRienTrouve } from "./actions";

/**
 * « Rien trouvé » : la photo a été cherchée sans succès, la ligne sort de
 * la liste (10/12/2026, Sarah). Libellé provisoire, repris de ses mots.
 */
export default function RienTrouve({ profileId }: { profileId: string }) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  return (
    <>
      <button
        type="button"
        disabled={enCours}
        onClick={() =>
          demarrer(async () => {
            const refus = await noterRienTrouve(profileId);
            setErreur(refus);
            if (!refus) router.refresh();
          })
        }
        style={{
          display: "block",
          marginTop: 8,
          padding: "4px 12px",
          border: "1px solid currentColor",
          borderRadius: 999,
          background: "none",
          font: "inherit",
          fontSize: 12,
          cursor: enCours ? "default" : "pointer",
        }}
      >
        {enCours ? "…" : "Rien trouvé"}
      </button>
      {erreur && <span className={formStyles.error}>{erreur}</span>}
    </>
  );
}
