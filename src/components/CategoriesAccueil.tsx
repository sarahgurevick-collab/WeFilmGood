"use client";

import { Fragment, useState } from "react";
import styles from "./CategoriesAccueil.module.css";

/*
 * Le texte sous le titre de l'accueil (04/12/2026, Sarah), à la place du
 * sous-titre « La plateforme de rencontres… » et du bouton « Dépose ton
 * projet ». La première phrase, en plus gros, remplace aussi la seconde
 * ligne du titre (« Explore son nouvel Univers ! ») : « Auteur,
 * Producteur, … CinéFan : explore ton nouvel univers propulsé par la
 * Maison des Scénaristes » ; les lignes suivantes sont plus petites
 * (étiquette git accueil-avant-accroche-categories).
 * Les catégories : « plutôt qu'un bouton, une couleur sur chaque catégorie de
 * talents ». Un clic sur une catégorie ouvre dessous une bande de sa
 * couleur ; plusieurs bandes ouvertes s'empilent, comme un accordéon.
 *
 * Le contenu des bandes n'est pas encore écrit (« on verra ce qu'on met
 * dedans ») : pour l'instant une bande ne montre que le nom de sa
 * catégorie. Les textes de Sarah iront dans `texte`. La prop `ouvrable`
 * permet de rendre les mots non cliquables (mots en couleur seulement).
 *
 * Le texte est celui de Sarah ; corrigés : thèmes, mots-clés, ébullition,
 * CinéFan (avec l'accent, comme le nom du site), et le « vous » passé au « tu »
 * (règle du 01/12).
 * Retour : étiquette git accueil-avant-categories-couleur.
 */

type Categorie = {
  id: string;
  nom: string;
  /** Couleur de la bande. */
  fond: string;
  /** Couleur du mot, lisible sur le fond noir. */
  mot: string;
  /** Texte sur la bande. */
  encre: string;
  /** L'explication, à écrire par Sarah. */
  texte: string | null;
};

// Les couleurs sont celles de l'anneau des chiffres de l'accueil.
const CATEGORIES: Categorie[] = [
  { id: "auteurs", nom: "Auteur", fond: "#da2c25", mot: "#ff6b63", encre: "#fff", texte: null },
  { id: "producteurs", nom: "Producteur", fond: "#35b05e", mot: "#4fd07c", encre: "#06210f", texte: null },
  { id: "comediens", nom: "Comédien", fond: "#f2c230", mot: "#f2c230", encre: "#2b2000", texte: null },
  { id: "compositeurs", nom: "Compositeur", fond: "#8e5bd0", mot: "#b48cf0", encre: "#fff", texte: null },
  { id: "autres", nom: "Autres Talents", fond: "#f08a3c", mot: "#f79a52", encre: "#2e1300", texte: null },
  { id: "cinefans", nom: "CinéFan", fond: "#3b8ef5", mot: "#7ab4ff", encre: "#fff", texte: null },
];

export default function CategoriesAccueil({
  ouvrable,
  motsCles,
  themes,
}: {
  ouvrable: boolean;
  /** Mots-clés différents en base ; nul si le compte n'a pas répondu. */
  motsCles: number | null;
  /** Mots différents posés sur les projets : les « thèmes » de l'adhésion. */
  themes: number | null;
}) {
  // Les deux nombres suivent la base (04/12, Sarah), arrondis au millier
  // le plus proche comme dans sa phrase : les thèmes sont ceux de la page
  // de l'adhésion (« 16 000 ? »), les mots-clés sont « les mots différents ».
  const milliers = (n: number | null, defaut: number) => Math.round((n ?? defaut) / 1000);
  const milliersThemes = milliers(themes, 16000);
  const milliersMots = milliers(motsCles, 28000);
  const [ouvertes, setOuvertes] = useState<string[]>([]);
  const basculer = (id: string) =>
    setOuvertes((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));

  return (
    <div className={styles.bloc}>
      <p className={styles.accroche}>
        {CATEGORIES.map((c, i) => (
          <Fragment key={c.id}>
            {ouvrable ? (
              <button
                type="button"
                className={styles.mot}
                style={{ color: c.mot }}
                aria-expanded={ouvertes.includes(c.id)}
                aria-controls={`bande-${c.id}`}
                onClick={() => basculer(c.id)}
              >
                {c.nom}
              </button>
            ) : (
              <span className={styles.motSeul} style={{ color: c.mot }}>
                {c.nom}
              </span>
            )}
            {i < CATEGORIES.length - 1 ? ", " : " : "}
          </Fragment>
        ))}
        explore ton nouvel univers propulsé par la Maison des Scénaristes
      </p>
      <p className={styles.texte}>
        {milliersThemes}&nbsp;000 thèmes &amp; {milliersMots}&nbsp;000 mots-clés font Matcher les projets, associer les
        Talents, et permettent aux Comédiens de donner vie à tes personnages.
      </p>
      <p className={styles.texte}>
        On met toujours nos neurones en ébullition pour t’aider à améliorer tes scripts&nbsp;!
      </p>

      {/* Les bandes, dans l'ordre des catégories, pas dans l'ordre des clics. */}
      {ouvrable && (
        <div className={styles.bandes}>
          {CATEGORIES.filter((c) => ouvertes.includes(c.id)).map((c) => (
            <div
              key={c.id}
              id={`bande-${c.id}`}
              className={styles.bande}
              style={{ background: c.fond, color: c.encre }}
            >
              <span className={styles.bandeNom}>{c.nom}</span>
              {c.texte && <p className={styles.bandeTexte}>{c.texte}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
