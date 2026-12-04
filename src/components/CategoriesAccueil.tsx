"use client";

import { Fragment, useState } from "react";
import styles from "./CategoriesAccueil.module.css";

/*
 * Le texte sous le titre de l'accueil (04/12/2026, Sarah), à la place du
 * sous-titre « La plateforme de rencontres… », du bouton « Dépose ton
 * projet » et de la seconde ligne du titre.
 *
 * Version du soir du 04/12 : une ligne par métier, qui dit à chacun quoi
 * faire (« Auteur ? Dépose ton projet et crée ton StoryPitch »…), puis deux
 * lignes plus petites. Avant, le même jour : « Auteur, Producteur, … CinéFan
 * : explore ton nouvel univers propulsé par la Maison des Scénaristes »
 * (étiquette git accueil-avant-texte-par-metier).
 *
 * Chaque métier a sa couleur ; un clic ouvre dessous une bande de cette
 * couleur, plusieurs bandes s'empilent comme un accordéon (« plutôt qu'un
 * bouton, une couleur sur chaque catégorie de talents »). Le contenu des
 * bandes n'est pas encore écrit (« on verra ce qu'on met dedans ») : une
 * bande ne montre que le nom de son métier ; les textes de Sarah iront
 * dans `texte`. La prop `ouvrable` permet de rendre les mots non cliquables.
 *
 * Le texte est celui de Sarah, mot pour mot ; seul « Producteurs » est
 * passé au singulier, à sa demande.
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
  { id: "compositeurs", nom: "Compositeur", fond: "#8e5bd0", mot: "#b48cf0", encre: "#fff", texte: null },
  { id: "comediens", nom: "Comédien", fond: "#f2c230", mot: "#f2c230", encre: "#2b2000", texte: null },
  { id: "producteurs", nom: "Producteur", fond: "#35b05e", mot: "#4fd07c", encre: "#06210f", texte: null },
  { id: "autres", nom: "Autres Talents", fond: "#f08a3c", mot: "#f79a52", encre: "#2e1300", texte: null },
  { id: "cinefans", nom: "CinéFan", fond: "#3b8ef5", mot: "#7ab4ff", encre: "#fff", texte: null },
];

// Une ligne par métier : le ou les métiers en couleur, puis la phrase.
const LIGNES: { ids: string[]; suite: string }[] = [
  { ids: ["auteurs"], suite: "\u00a0? Dépose ton projet et crée ton StoryPitch" },
  { ids: ["compositeurs"], suite: "\u00a0? Dépose ton MusicPitch" },
  { ids: ["comediens"], suite: "\u00a0? Donne vie aux personnages avec un ComedyPitch" },
  { ids: ["producteurs"], suite: "\u00a0? Une pépite à dénicher ou un co-producteur avec qui s’associer." },
  { ids: ["autres", "cinefans"], suite: "\u00a0: on a tous besoin de vous\u00a0!" },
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
      <div className={styles.lignes}>
        {LIGNES.map((l) => (
          <p key={l.ids.join("-")} className={styles.accroche}>
            {l.ids.map((id, i) => {
              const c = CATEGORIES.find((x) => x.id === id)!;
              return (
                <Fragment key={id}>
                  {i > 0 && " & "}
                  {ouvrable ? (
                    <button
                      type="button"
                      className={styles.mot}
                      style={{ color: c.mot }}
                      aria-expanded={ouvertes.includes(id)}
                      aria-controls={`bande-${id}`}
                      onClick={() => basculer(id)}
                    >
                      {c.nom}
                    </button>
                  ) : (
                    <span className={styles.motSeul} style={{ color: c.mot }}>
                      {c.nom}
                    </span>
                  )}
                </Fragment>
              );
            })}
            {l.suite}
          </p>
        ))}
      </div>
      <p className={styles.texte}>
        {milliersThemes}&nbsp;000 thèmes &amp; {milliersMots}&nbsp;000 mots-clés font matcher les
        Projets entre eux et les Talents aux Projets.
      </p>
      <p className={styles.texte}>
        Plus de 50 scénaristes Pro mettent leurs neurones en ébullition pour t’aider à améliorer
        tes scripts&nbsp;!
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
