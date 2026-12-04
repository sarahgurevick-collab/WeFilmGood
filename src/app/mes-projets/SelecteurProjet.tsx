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
// Une couleur par projet (04/12, Sarah) : celles du logo — rouge, jaune
// « for Humanity », bleu « for Education », vert « for Planet » — et
// l'orangé du feu d'artifice.
// Plus de jaune (04/12, Sarah) : illisible depuis que la page est sur fond
// blanc ; un violet prend sa place.
const COULEURS = ["#e25a54", "#8a63d2", "#3b8ef5", "#35b05e", "#ff8a5c"];

export default function SelecteurProjet({
  projets,
  courant,
}: {
  projets: { id: string; titre: string }[];
  courant: string;
}) {
  const router = useRouter();
  // Le projet en cours d'abord, puis trois autres au plus. Chaque projet
  // garde sa couleur, d'après sa place dans la liste de l'auteur.
  const colores = projets.map((p, i) => ({ ...p, couleur: COULEURS[i % COULEURS.length] }));
  const enCours = colores.find((p) => p.id === courant) ?? colores[0];
  const titres = [enCours, ...colores.filter((p) => p.id !== enCours.id).slice(0, 3)];
  const nombre = titres.length;
  // La roue : les titres répétés pour qu'elle compte au moins cinq crans.
  // Un titre sort par le haut en s'effaçant et revient par le bas sans
  // qu'on le voie, même avec deux projets.
  const roue = Array.from({ length: nombre * Math.ceil(5 / nombre) }, (_, i) => titres[i % nombre]);
  const [cran, setCran] = useState(0);

  useEffect(() => {
    if (nombre < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Environ trois secondes quel que soit le nombre de projets (04/12,
    // Sarah) : avec deux ou trois titres, la roue fait plusieurs tours. Le
    // nombre de crans est un multiple du nombre de titres : elle s'arrête
    // sur le projet en cours.
    const crans = nombre * Math.max(1, Math.round(5 / nombre));
    let fait = 0;
    const horloge = window.setInterval(() => {
      fait += 1;
      setCran(fait);
      if (fait >= crans) window.clearInterval(horloge);
    }, 3000 / crans);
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
      {roue.map((p, i) => {
        // À quelle distance du milieu : 0 = en cours, +1 = le suivant (en
        // dessous), −1 = celui qui vient de passer (au-dessus) ; au-delà,
        // invisible.
        let ecart = (((i - cran) % roue.length) + roue.length) % roue.length;
        if (ecart >= roue.length - 2) ecart -= roue.length;
        return (
          <span
            key={i}
            className={styles.selecteurTitre}
            aria-hidden="true"
            style={{
              color: nombre > 1 ? p.couleur : undefined,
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
