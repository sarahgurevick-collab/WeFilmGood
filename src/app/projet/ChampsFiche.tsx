import type { ReactNode } from "react";
import ChampAvecCompteur from "@/components/ChampAvecCompteur";
import ChampTitre from "./ChampTitre";
import LibelleSelection from "./LibelleSelection";
import ChoixGenre, { type SousGenre } from "./ChoixGenre";
import MotsClesAuteur, { type MotInitial, type Nuages } from "./MotsClesAuteur";
import type { Match } from "./match";
import formStyles from "@/components/form.module.css";
import styles from "./deposer.module.css";

// Un documentaire ou un film d'animation n'est pas un format : selon sa
// durée, c'est un long ou un court métrage. Les quatre valeurs ci-dessous
// sont les seules utilisées, ici comme sur l'ancienne plateforme.
export const FORMATS = [
  { value: "long_metrage", label: "Long métrage" },
  { value: "court_metrage", label: "Court métrage" },
  { value: "serie", label: "Série" },
  { value: "immersif_360_vr", label: "Format immersif (360/VR)" },
];

// Trois tranches seulement (27/09/2026, libellés de Sarah) : les cinq
// tranches de WFG 1 étaient trop fines pour chercher un projet.
/**
 * L'avancement du projet : la liste de WFG 1, mot pour mot (Sarah, 07/12 :
 * « il manque l'état d'avancement du projet sur les fiches projets »).
 */
export const AVANCEMENTS = [
  { value: "roman_nouvelle", label: "Roman/nouvelle" },
  { value: "synopsis_court", label: "Synopsis court (moins de 5 pages)" },
  { value: "traitement", label: "Traitement" },
  { value: "premiere_version", label: "1ère version du scénario" },
  { value: "deuxieme_version_ou_plus", label: "2ème version (et plus)" },
];

export const BUDGETS = [
  { value: "petit", label: "Petits budgets (< 1 M€)" },
  { value: "milieu", label: "Films du milieu" },
  { value: "gros", label: "Gros budgets (> 7 M€)" },
];

// « Public » veut dire deux choses sur le site : ici, c'est celui à qui
// le film s'adresse, jamais la visibilité de la fiche.
// Les audiences (27/09/2026, libellés de Sarah), plus « Tous publics »
// repris de WFG 1.
export const AUDIENCES = [
  { value: "jeune_public", label: "Jeune public (3 à 12 ans)" },
  { value: "jeunes_adultes", label: "Jeunes adultes (15 à 25 ans)" },
  { value: "adultes", label: "Adultes et seniors" },
  { value: "tous_publics", label: "Tous publics" },
];

export type ValeursFiche = {
  title: string;
  tagline: string | null;
  /** vrai tant que la tagline est celle proposée par WeFilmGood (l'auteur ne l'a pas changée) */
  tagline_proposee?: boolean | null;
  logline: string | null;
  synopsis?: string | null;
  format: string | null;
  genre_slug: string | null;
  /** Les sous-genres de la fiche (04/11), dans l'ordre. */
  sous_genres?: string[];
  /** Marches 3 et 4 du genre (04/11) : fiction / documentaire, technique. */
  postures?: string[] | null;
  techniques?: string[] | null;
  /** Les mots-clés choisis par l'auteur (07/11), dix au plus. */
  /** Les mots-clés de l'auteur et leur thème (07/11). */
  mots_cles_auteur?: MotInitial[];
  budget_range: string | null;
  target_audience: string | null;
  has_awards: boolean;
  awards_detail: string | null;
};

/**
 * Les champs du bloc 1, partagés entre la création et la modification.
 * Le formulaire qui les entoure doit porter la classe `formulaire` de
 * deposer.module.css : c'est elle qui n'affiche le détail des prix que
 * sur OUI.
 *
 * Quatre champs portent l'astérisque des éléments essentiels : le titre,
 * le format, le genre principal et la tagline. Sans eux, pas de fiche.
 * Tout le reste peut venir plus tard, mais une fiche mieux remplie est
 * mieux mise en avant par le site.
 */
export default function ChampsFiche({
  valeurs,
  existants,
  genres,
  sousGenres = [],
  selections = [],
  nuages = {},
  match = null,
  avantNuage,
}: {
  valeurs: ValeursFiche | null;
  /** Les fiches que l'auteur a déjà (création seulement) : garde-fou sur le titre. */
  existants?: { id: string; title: string }[];
  genres: { slug: string; label_fr: string }[];
  sousGenres?: SousGenre[];
  /** Les sélections de la Maison des Scénaristes (« Cannes 2013 »…), posées par l'administration seule. */
  selections?: string[];
  /** Les trois nuages de mots-clés (07/11), lus en base. */
  nuages?: Nuages;
  /** Le match du projet (23/11), sur la modification seulement. */
  match?: Match | null;
  /** Ce que la page ajoute avant le nuage, qui reste le dernier champ (l'image d'une nouvelle fiche). */
  avantNuage?: ReactNode;
}) {
  return (
    <>
      {existants ? (
        // Nouvelle fiche : le titre est surveillé (garde-fou contre les doublons).
        <ChampTitre existants={existants} />
      ) : (
        <label className={formStyles.field}>
          <span>Titre *</span>
          <input type="text" name="title" required defaultValue={valeurs?.title ?? ""} />
        </label>
      )}

      {/* Les prix sous le titre (07/11, Sarah) : sous le nuage des mots-clés, on ne voyait plus la question. */}
      <label className={styles.question}>
        <span>Ton projet a-t-il eu des prix ou des sélections ?</span>
        <span className={styles.interrupteur}>
          {selections.length > 0 ? (
            <>
              {/* Une sélection de la Maison des Scénaristes : l'interrupteur reste sur OUI. */}
              <input type="checkbox" name="has_awards_verrou" defaultChecked disabled />
              <input type="hidden" name="has_awards" value="oui" />
            </>
          ) : (
            <input type="checkbox" name="has_awards" value="oui" defaultChecked={valeurs?.has_awards ?? false} />
          )}
          <span className={styles.rond} aria-hidden="true" />
        </span>
      </label>
      {selections.length > 0 && (
        <div className={`${styles.prix} ${styles.selectionsMaison}`}>
          {selections.map((s) => (
            <span key={s}>
              <LibelleSelection libelle={s} />
            </span>
          ))}
        </div>
      )}
      <label className={`${formStyles.field} ${styles.prix}`}>
        {/* Notre sélection est déjà inscrite au-dessus : la case ne sert qu'aux
            autres prix (Sarah, 25/10). */}
        {/* « Autres prix (facultatif) » s'écrit en gris dans le cadre (Sarah, 05/12). */}
        {selections.length === 0 && <span>Lesquels ?</span>}
        <textarea
          name="awards_detail"
          rows={3}
          aria-label={selections.length > 0 ? "Autres prix (facultatif)" : undefined}
          placeholder={selections.length > 0 ? "Autres prix (facultatif)" : "Festival, année, prix obtenu…"}
          defaultValue={valeurs?.awards_detail ?? ""}
        />
      </label>

      {/* Format, genre, budget et audience : une seule décision d'ensemble,
          groupée juste sous le titre plutôt que quatre champs isolés plus
          bas dans le formulaire. Pas de « lieu de l'histoire » : sur WFG 2,
          ce sont les mots-clés générés qui s'en chargent, bien mieux que la
          liste manuelle de WFG 1 (décision de Sarah, 22/09/2026).
          Budget et audience disparaissent pour un court métrage (27/09) :
          il est fait pour les festivals, sans modèle économique. Même chose
          pour un format immersif 360/VR (09/11, Sarah). */}
      <div className={styles.groupe}>
        <label className={formStyles.field}>
          <span>Format *</span>
          <select name="format" required defaultValue={valeurs?.format ?? ""}>
            <option value="" disabled>
              Choisir un format
            </option>
            {FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <label className={`${formStyles.field} ${styles.horsCourt}`}>
          <span>Budget estimé</span>
          <select name="budget_range" defaultValue={valeurs?.budget_range ?? ""}>
            <option value="">Non précisé</option>
            {BUDGETS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
        </label>
        <label className={`${formStyles.field} ${styles.horsCourt}`}>
          <span>Audience ciblée</span>
          <select name="target_audience" defaultValue={valeurs?.target_audience ?? ""}>
            <option value="">Non précisé</option>
            {AUDIENCES.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
        {/* Le genre en tags, sur toute la largeur (04/11) : la famille, puis ses sous-genres. */}
        <ChoixGenre
          genres={genres}
          sousGenres={sousGenres}
          genreInitial={valeurs?.genre_slug ?? null}
          sousGenresInitiaux={valeurs?.sous_genres ?? []}
          posturesInitiales={valeurs?.postures ?? []}
          techniquesInitiales={valeurs?.techniques ?? []}
        />
      </div>

      <ChampAvecCompteur
        nom="tagline"
        libelle="Tagline"
        indication={
          valeurs?.tagline_proposee
            ? "Proposée par WeFilmGood — tu peux la modifier"
            : "Ta phrase d'accroche — une ou deux phrases courtes"
        }
        limite={300}
        lignes={3}
        valeurInitiale={valeurs?.tagline ?? ""}
        requis
      />
      <ChampAvecCompteur
        nom="logline"
        libelle="Logline"
        indication="Un petit résumé de l'histoire, en quelques phrases"
        limite={600}
        lignes={6}
        valeurInitiale={valeurs?.logline ?? ""}
      />
      <ChampAvecCompteur
        nom="synopsis"
        libelle="Plus…"
        indication="Informations supplémentaires sur le projet : lien vers un teaser…"
        limite={1000}
        lignes={4}
        valeurInitiale={valeurs?.synopsis ?? ""}
      />

      {avantNuage}

      {/* Le nuage des mots-clés en dernier (07/11, Sarah) : plus rien après lui. */}
      <MotsClesAuteur initiaux={valeurs?.mots_cles_auteur ?? []} nuages={nuages} match={match} />
    </>
  );
}
