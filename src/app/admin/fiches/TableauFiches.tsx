"use client";

import CoeurNote from "@/components/CoeurNote";
import Etoiles from "@/components/Etoiles";
import { useMemo, useState, type ReactNode } from "react";
import MenuCases from "./MenuCases";
import adminStyles from "../admin.module.css";
import styles from "./fiches.module.css";
import { choisirBandeau, modifierSelection } from "@/app/projet/[id]/actions";
import { BANDEAUX } from "@/components/Bandeau";

export type LigneFiche = {
  cle: string;
  date: string | null;
  lecteur: string | null;
  lecteurEmail: string | null;
  scenariste: string | null;
  /** Code du pays où habite l'auteur (FR, BE…), pour « Réalisateur + pays ». */
  paysAuteur: string | null;
  titre: string | null;
  /** La logline du projet, en texte brut. */
  logline: string;
  projetId: string | null;
  /** Le bandeau du projet (signé, tourné, primé), s'il en porte un. */
  bandeau: string | null;
  format: string | null;
  langue: string | null;
  statut: string;
  note: number | null;
  /** L'analyse entière, en texte brut. */
  analyse: string;
  /** De 1 à 5, null quand l'auteur n'a pas noté. */
  satisfaction: number | null;
  /** Page de relecture, pour les fiches rendues sur le nouveau site. */
  lienFiche: string | null;
};

const FORMATS: Record<string, string> = {
  long_metrage: "LM",
  court_metrage: "CM",
  serie: "TV",
  immersif_360_vr: "VR",
};

type Colonne =
  | "date"
  | "lecteur"
  | "scenariste"
  | "titre"
  | "format"
  | "statut"
  | "note"
  | "satisfaction"
  | "paysAuteur";

const COLONNES: { cle: Colonne; libelle: string }[] = [
  { cle: "date", libelle: "Date" },
  { cle: "lecteur", libelle: "Lecteur" },
  { cle: "scenariste", libelle: "Scénariste" },
  { cle: "titre", libelle: "Titre" },
  { cle: "format", libelle: "Format" },
  { cle: "note", libelle: "Note" },
];

const TOUS_FORMATS = ["CM", "LM", "TV", "VR"];

const formatCourt = (l: LigneFiche) =>
  l.format ? (FORMATS[l.format] ?? l.format) : "";

function valeur(l: LigneFiche, c: Colonne): string | number {
  switch (c) {
    case "format":
      return formatCourt(l);
    case "note":
      return l.note ?? -1;
    case "satisfaction":
      return l.satisfaction ?? -1;
    default:
      return (l[c] ?? "").toString().toLowerCase();
  }
}

const sansAccents = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export default function TableauFiches({
  lignes,
  uneSeuleAnnee,
  selectionsDe,
  auteurRealise,
  selectionsConnues,
  retour,
  selecteurAnnees,
}: {
  lignes: LigneFiche[];
  /** Une seule année cochée : inutile de la répéter à chaque ligne. */
  uneSeuleAnnee: boolean;
  /** Les sélections de la Maison des Scénaristes, par projet (28/09). */
  selectionsDe: Record<string, string[]>;
  /** Les projets dont l'auteur a coché Réalisateur parmi ses métiers (08/12). */
  auteurRealise: string[];
  /** Toutes les sélections connues, proposées en cours de frappe. */
  selectionsConnues: string[];
  /** L'adresse de cette page, pour y revenir après un ajout. */
  retour: string;
  /** Le sélecteur d'années, posé à côté de celui des formats. */
  selecteurAnnees: ReactNode;
}) {
  const [recherche, setRecherche] = useState("");
  // Le long métrage est ce que Sarah regarde d'abord ; les autres se cochent.
  const [formats, setFormats] = useState<Set<string>>(new Set(["LM"]));
  const [tri, setTri] = useState<{ colonne: Colonne; sens: 1 | -1 }>({
    colonne: "date",
    sens: -1,
  });
  const [ouvertes, setOuvertes] = useState<Set<string>>(new Set());
  // La colonne en plus (28/09) : les sélections de la Maison des
  // Scénaristes, ou le bandeau — rarement les deux, la page reste courte.
  const [colonne, setColonne] = useState<"aucune" | "selection" | "bandeau" | "satisfaction" | "realisation" | "logline">("aucune");

  // « Réalisation » est aussi un filtre (08/12, Sarah : « je veux que ce soit
  // un filtre », « Les scénaristes qui réalisent aussi ») : ne restent que
  // les fiches dont l'auteur a coché Réalisateur parmi ses métiers.
  const avecRealisation = colonne === "realisation";
  const projetsRealises = useMemo(() => new Set(auteurRealise), [auteurRealise]);

  const affichees = useMemo(() => {
    const mots = sansAccents(recherche).split(/\s+/).filter(Boolean);
    const filtrees = lignes.filter((l) => {
      if (avecRealisation && !(l.projetId && projetsRealises.has(l.projetId))) return false;
      // Les quatre cochés : tout passe, y compris les projets sans format.
      if (formats.size < TOUS_FORMATS.length && !formats.has(formatCourt(l)))
        return false;
      if (mots.length === 0) return true;
      const texte = sansAccents(
        [
          l.lecteur,
          l.lecteurEmail,
          l.scenariste,
          l.titre,
          l.analyse,
          l.statut,
        ].join(" "),
      );
      return mots.every((m) => texte.includes(m));
    });
    const { colonne, sens } = tri;
    // Les lignes dont le titre contient ce qu'on cherche passent en tête
    // (22/11, Sarah) : « La Part des Anges » ramenait 62 fiches, chaque mot
    // se trouvant quelque part dans une analyse, et la bonne était noyée.
    const cherche = mots.join(" ");
    const parTitre = (l: LigneFiche) =>
      cherche && sansAccents(l.titre ?? "").replace(/\s+/g, " ").includes(cherche) ? 0 : 1;
    return filtrees.sort((a, b) => {
      const ecart = parTitre(a) - parTitre(b);
      if (ecart) return ecart;
      const va = valeur(a, colonne);
      const vb = valeur(b, colonne);
      return (va < vb ? -1 : va > vb ? 1 : 0) * sens;
    });
  }, [lignes, recherche, formats, tri, avecRealisation, projetsRealises]);

  const trier = (colonne: Colonne) =>
    setTri((t) =>
      t.colonne === colonne
        ? { colonne, sens: t.sens === 1 ? -1 : 1 }
        : {
            colonne,
            sens:
              colonne === "date" ||
              colonne === "note" ||
              colonne === "satisfaction"
                ? -1
                : 1,
          },
    );

  const basculer = (cle: string) =>
    setOuvertes((o) => {
      const n = new Set(o);
      if (n.has(cle)) n.delete(cle);
      else n.add(cle);
      return n;
    });

  const entete = (c: Colonne, libelle: string) => (
    <th key={c}>
      <button type="button" className={styles.tri} onClick={() => trier(c)}>
        {libelle}
        <span aria-hidden="true">
          {tri.colonne === c ? (tri.sens === 1 ? " ▲" : " ▼") : " ↕"}
        </span>
      </button>
    </th>
  );

  return (
    <>
      <div className={styles.outils}>
        <input
          type="search"
          className={styles.recherche}
          placeholder="Rechercher : lecteur, scénariste, titre, n'importe quel mot des analyses…"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
        <label className={styles.colonneEnPlus}>
          <span>Colonne en plus</span>
          <select value={colonne} onChange={(e) => setColonne(e.target.value as typeof colonne)}>
            <option value="aucune">Aucune</option>
            <option value="logline">Logline</option>
            <option value="selection">Sélection MdS</option>
            <option value="bandeau">Bandeau</option>
            <option value="satisfaction">Satisfaction de l&apos;auteur</option>
            <option value="realisation">Réalisateur + pays</option>
          </select>
        </label>
        {selecteurAnnees}
        <MenuCases
          libelle="Format"
          options={TOUS_FORMATS.map((f) => ({ valeur: f, libelle: f }))}
          choisies={[...formats]}
          resume={
            formats.size === 0
              ? "Aucun"
              : formats.size === TOUS_FORMATS.length
                ? "Tous"
                : TOUS_FORMATS.filter((f) => formats.has(f)).join(", ")
          }
          onChange={(suivants) => setFormats(new Set(suivants))}
        />
      </div>

      <p className={styles.compte}>
        {affichees.length.toLocaleString("fr-FR")} fiche
        {affichees.length > 1 ? "s" : ""}
        {affichees.length !== lignes.length &&
          ` sur ${lignes.length.toLocaleString("fr-FR")}`}
      </p>

      {affichees.length === 0 ? (
        <p className={styles.compte}>Aucune fiche.</p>
      ) : (
        <div className={styles.defilement}>
          <table className={`${adminStyles.table} ${styles.table}`}>
            <thead>
              <tr>
                {/* « Réalisateur + pays » se range à côté du titre (09/12, Sarah). */}
                {COLONNES.flatMap(({ cle, libelle }) =>
                  cle === "titre" && colonne === "realisation"
                    ? [entete(cle, libelle), entete("paysAuteur", "Réalisateur + pays")]
                    : cle === "titre" && colonne === "logline"
                      ? [entete(cle, libelle), <th key="logline">Logline</th>]
                      : [entete(cle, libelle)],
                )}
                <th>Analyse</th>
                {colonne === "satisfaction" && entete("satisfaction", "Satisfaction")}
                {colonne === "selection" && <th>Sélection MdS</th>}
                {colonne === "bandeau" && <th>Bandeau</th>}
              </tr>
            </thead>
            <tbody>
              {affichees.map((l) => (
                <tr key={l.cle}>
                  <td className={`${styles.serre} ${styles.date}`}>
                    {l.date
                      ? new Date(l.date).toLocaleDateString("fr-FR", {
                          day: "2-digit",
                          month: "2-digit",
                          ...(uneSeuleAnnee ? {} : { year: "2-digit" }),
                        })
                      : "—"}
                  </td>
                  <td className={styles.lecteur}>
                    <strong>{l.lecteur ?? "—"}</strong>
                    {l.lecteurEmail && (
                      <span className={styles.email} title={l.lecteurEmail}>
                        {l.lecteurEmail}
                      </span>
                    )}
                  </td>
                  <td>{l.scenariste ?? "—"}</td>
                  <td>
                    {l.projetId ? (
                      <a
                        href={`/projet/${l.projetId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {l.titre ?? "Sans titre"}
                      </a>
                    ) : (
                      (l.titre ?? "Projet supprimé")
                    )}
                  </td>
                  {/* Une seule ligne dans le sélecteur (09/12, Sarah : « R pour
                      réalisateur me suffit. A côté son code pays ») : le filtre
                      ne garde que les auteurs qui réalisent, d'où le R. */}
                  {colonne === "realisation" && (
                    <td className={styles.serre}>R {l.paysAuteur ?? "—"}</td>
                  )}
                  {/* La logline entière, à côté du titre (17/12, Sarah : « cela
                      nous aidera à la sélection »). */}
                  {colonne === "logline" && (
                    <td className={styles.logline}>{l.logline || "—"}</td>
                  )}
                  <td className={styles.serre}>{formatCourt(l) || "—"}</td>
                  <td className={`${styles.serre} ${styles.note}`}>
                    <Note ligne={l} />
                  </td>
                  <td className={styles.analyse}>
                    {l.analyse ? (
                      <button
                        type="button"
                        className={
                          ouvertes.has(l.cle)
                            ? styles.analyseOuverte
                            : styles.analyseFermee
                        }
                        onClick={() => basculer(l.cle)}
                        title={ouvertes.has(l.cle) ? "Replier" : "Déplier"}
                      >
                        {l.analyse}
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                  {colonne === "satisfaction" && (
                  <td
                    className={`${styles.serre} ${styles.etoiles}`}
                    aria-label={
                      l.satisfaction ? `${l.satisfaction} sur 5` : "Pas de note"
                    }
                  >
                    <Etoiles note={l.satisfaction} taille={14} />
                  </td>
                  )}
                  {colonne === "bandeau" && (
                    <td className={styles.selection}>
                      {l.projetId ? (
                        <form action={choisirBandeau} className={styles.selectionLigne}>
                          <input type="hidden" name="project_id" value={l.projetId} />
                          <input type="hidden" name="retour" value={retour} />
                          <select
                            name="bandeau"
                            defaultValue={l.bandeau ?? ""}
                            onChange={(e) => e.currentTarget.form?.requestSubmit()}
                            className={styles.selectionSaisie}
                          >
                            <option value="">— Aucun —</option>
                            {Object.entries(BANDEAUX).map(([cle, libelle]) => (
                              <option key={cle} value={cle}>
                                {libelle}
                              </option>
                            ))}
                          </select>
                        </form>
                      ) : (
                        "—"
                      )}
                    </td>
                  )}
                  {colonne === "selection" && (
                  <td className={styles.selection}>
                    {l.projetId ? (
                      <>
                        {(selectionsDe[l.projetId] ?? []).map((sel) => (
                          <form key={sel} action={modifierSelection} className={styles.selectionLigne}>
                            <input type="hidden" name="project_id" value={l.projetId ?? ""} />
                            <input type="hidden" name="libelle" value={sel} />
                            <input type="hidden" name="geste" value="retirer" />
                            <input type="hidden" name="retour" value={retour} />
                            <span>{sel}</span>
                            <button type="submit" title="Retirer" aria-label={`Retirer ${sel}`}>
                              Retirer
                            </button>
                          </form>
                        ))}
                        <form action={modifierSelection} className={styles.selectionLigne}>
                          <input type="hidden" name="project_id" value={l.projetId ?? ""} />
                          <input type="hidden" name="retour" value={retour} />
                          <input
                            type="text"
                            name="libelle"
                            list="selections-connues"
                            placeholder="+ Cannes 2026"
                            maxLength={80}
                            className={styles.selectionSaisie}
                            title="Ajouter une sélection : tape, puis Entrée"
                          />
                        </form>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <datalist id="selections-connues">
            {selectionsConnues.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </div>
      )}
    </>
  );
}

/**
 * La note. En orange quand la fiche attend la relecture de Sarah (28/09) :
 * c'est la note du lecteur, à confirmer — un clic ouvre la page de
 * relecture. Rien de particulier sinon : une fiche vérifiée s'affiche
 * telle quelle, et une fiche ne se rejette jamais (décision du 23/09).
 */
function Note({ ligne }: { ligne: LigneFiche }) {
  const texte = (
    <>
      {ligne.note ?? "—"}
      <CoeurNote note={ligne.note} />
    </>
  );
  if (ligne.statut !== "À valider") return texte;
  const titre = "Fiche à relire — note du lecteur, à confirmer";
  return ligne.lienFiche ? (
    <a href={ligne.lienFiche} className={styles.noteAValider} title={titre}>
      {texte}
    </a>
  ) : (
    <span className={styles.noteAValider} title={titre}>
      {texte}
    </span>
  );
}
