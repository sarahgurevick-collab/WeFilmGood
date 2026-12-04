"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./page.module.css";

/**
 * Le sélecteur de projet : changer de projet change la page. La création
 * d'une fiche est la dernière ligne de la liste (01/10) : l'auteur voit
 * d'abord ses fiches — sur WFG 1, beaucoup en recréaient une pour le
 * même projet.
 *
 * Un ovale à côté du titre « Mes projets » (04/12, Sarah : « pas assez
 * visible », « on a beaucoup d'ovale »). Avec plusieurs projets, les titres
 * y font un tour à l'arrivée, comme la roulette des thèmes des mots-clés,
 * puis s'arrêtent sur le projet en cours : le mouvement dit qu'il y en a
 * d'autres. Un clic ouvre la liste de l'appareil (posée, invisible, sur
 * tout l'ovale) — pas de bouton « nouvelle fiche » à part.
 */
export default function SelecteurProjet({
  projets,
  courant,
}: {
  projets: { id: string; titre: string }[];
  courant: string;
}) {
  const router = useRouter();
  // Le projet en cours d'abord, puis trois autres au plus : le tour ne
  // dure jamais plus de deux à trois secondes, même avec seize projets.
  const enCours = projets.find((p) => p.id === courant) ?? projets[0];
  const titres = [enCours, ...projets.filter((p) => p.id !== enCours.id).slice(0, 3)];
  const nombre = titres.length;
  const [cran, setCran] = useState(0);

  useEffect(() => {
    if (nombre < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let fait = 0;
    const horloge = window.setInterval(() => {
      fait += 1;
      setCran(fait % nombre);
      if (fait >= nombre) window.clearInterval(horloge);
    }, 650);
    return () => window.clearInterval(horloge);
    // Une seule fois, à l'arrivée sur la page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <label className={styles.selecteur}>
      {/* Les titres, invisibles : le plus long donne sa largeur à l'ovale. */}
      {titres.map((p) => (
        <span key={`g-${p.id}`} className={styles.selecteurGabarit} aria-hidden="true">
          {p.titre}
        </span>
      ))}
      {titres.map((p, i) => {
        // À quelle distance du milieu : 0 = en cours, ±1 = voisin estompé.
        let ecart = (((i - cran) % nombre) + nombre) % nombre;
        if (ecart > nombre / 2) ecart -= nombre;
        return (
          <span
            key={p.id}
            className={styles.selecteurTitre}
            aria-hidden="true"
            style={{
              transform: `translateY(${ecart * 24}px) scale(${ecart === 0 ? 1 : 0.8})`,
              opacity: ecart === 0 ? 1 : Math.abs(ecart) === 1 ? 0.35 : 0,
            }}
          >
            {p.titre}
          </span>
        );
      })}
      <span className={styles.selecteurChevron} aria-hidden="true" />
      <select
        aria-label="Projet"
        value={enCours.id}
        onChange={(e) =>
          router.push(e.target.value === "nouveau" ? "/projet" : `/mes-projets?projet=${e.target.value}`)
        }
      >
        {projets.map((p) => (
          <option key={p.id} value={p.id}>
            {p.titre}
          </option>
        ))}
        <option value="nouveau">+ Nouvelle fiche projet</option>
      </select>
    </label>
  );
}
