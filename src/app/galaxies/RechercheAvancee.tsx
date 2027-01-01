"use client";

import { nombreDeFiltres } from "./filtres";
import MenuFiltre, { Reinitialiser } from "./MenuFiltre";
import { COULEUR, FAMILLES, tagCache, useFiltres, type Famille } from "./tags";
import styles from "./projets.module.css";

// Le mot de chaque menu (maquette de Sarah, 01/01/2027).
const NOM: Record<Famille, string> = {
  format: "Format",
  genre: "Genre",
  audience: "Public visé",
  budget: "Budget",
};

/**
 * Les filtres des projets, sous la barre de recherche. Depuis le 01/01/2027
 * (maquette de Sarah) : un menu déroulant par famille, à la place du cadre
 * « Recherche avancée » et de ses lignes de tags. Un seul choix par menu
 * (« il serait plus simple de ne pas autoriser le choix multiple »), aux
 * couleurs des familles (format bleu, genre rouge). Les filtres s'ajoutent
 * à la recherche par mot, ils ne la remplacent pas.
 */
export default function RechercheAvancee() {
  const ctx = useFiltres();
  if (!ctx) return null;
  const { filtres, tags, choisir, effacer } = ctx;

  return (
    <div className={styles.filtres}>
      {FAMILLES.map((famille) => (
        <MenuFiltre
          key={famille}
          nom={NOM[famille]}
          couleur={COULEUR[famille]}
          choix={tags.filter((t) => t.famille === famille && !tagCache(t, filtres))}
          valeur={filtres[famille]}
          onChoisir={(valeur) => choisir(famille, valeur)}
        />
      ))}

      {/* Retirés du panneau le 30/09 (décision de Sarah) : « Signé, tourné
          ou primé », « Équipe déjà en place », « Sélection de la Maison des
          Scénaristes » et « Comédien·ne envisagé·e ». Les filtres existent
          toujours dans l'adresse (?bandeau=…), pour un futur emplacement. */}

      {nombreDeFiltres(filtres) > 0 && <Reinitialiser onClick={effacer} />}
    </div>
  );
}
