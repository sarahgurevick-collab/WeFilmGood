"use client";

import { useRouter } from "next/navigation";
import styles from "./page.module.css";

/** Le sélecteur de projet de « Film proche » : un auteur qui a plusieurs fiches passe de l'une à l'autre. */
export default function SelecteurProjet({
  projets,
  courant,
}: {
  projets: { id: string; titre: string }[];
  courant: string;
}) {
  const router = useRouter();
  return (
    <label className={styles.selecteur}>
      <span>Projet</span>
      <select value={courant} onChange={(e) => router.push(`/film-proche?projet=${e.target.value}`)}>
        {projets.map((p) => (
          <option key={p.id} value={p.id}>
            {p.titre}
          </option>
        ))}
      </select>
    </label>
  );
}
