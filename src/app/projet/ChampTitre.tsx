"use client";

import Link from "next/link";
import { useState } from "react";
import formStyles from "@/components/form.module.css";
import { ficheSemblable } from "./titres";

/**
 * Le titre d'une nouvelle fiche, avec le garde-fou (10/10, Sarah) : si
 * l'auteur a déjà une fiche au même titre, on le lui dit sous le champ,
 * avec le lien vers elle. La case « C'est bien un autre projet » est retirée
 * (02/12, Sarah) : le serveur refuse une seconde fiche au même titre dans
 * le même format, et l'accepte dans un autre format (adaptation).
 */
export default function ChampTitre({ existants }: { existants: { id: string; title: string }[] }) {
  const [titre, setTitre] = useState("");
  const semblable = ficheSemblable(titre, existants);
  return (
    <label className={formStyles.field}>
      <span>Titre *</span>
      <input type="text" name="title" required value={titre} onChange={(e) => setTitre(e.target.value)} />
      {semblable && (
        <span className={formStyles.hint} style={{ color: "#b3261e" }}>
          Vous avez déjà une fiche « {semblable.title} ».{" "}
          <Link href={`/projet/${semblable.id}`}>Voir cette fiche</Link>
        </span>
      )}
    </label>
  );
}
