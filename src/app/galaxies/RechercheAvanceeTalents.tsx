"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import MenuFiltre, { Reinitialiser } from "./MenuFiltre";
import {
  AUCUN_TALENT,
  FAMILLES_TALENT,
  adresseTalents,
  nombreDeFiltresTalents,
  type ChoixTalents,
  type FamilleTalent,
  type FiltresTalents,
} from "./filtres-talents";
import styles from "./projets.module.css";

/**
 * Les filtres des talents (01/01/2027, Sarah : « Métier | Pays | Langues ») : les mêmes menus déroulants que les projets et les
 * personnages, un seul choix par menu, une couleur par famille.
 */
const COULEUR: Record<FamilleTalent, string> = {
  metier: styles.tagBleu,
  pays: styles.tagVert,
  langue: styles.tagJaune,
};

// Les mots de Sarah (01/01/2027). « Pays » et non « Région / Pays » : la base
// ne connaît que le pays de résidence (« Oui, renomme le menu Pays »).
const NOM: Record<FamilleTalent, string> = {
  metier: "Métier",
  pays: "Pays",
  langue: "Langues",
};

export default function RechercheAvanceeTalents({
  filtres: filtresDeLaPage,
  choix,
}: {
  filtres: FiltresTalents;
  choix: ChoixTalents;
}) {
  const router = useRouter();
  const [, demarrer] = useTransition();
  // Le bouton prend son choix tout de suite, la page suit.
  const [filtres, setFiltres] = useOptimistic(filtresDeLaPage);

  const appliquer = (suivants: FiltresTalents) => {
    demarrer(() => {
      setFiltres(suivants);
      router.push(adresseTalents(suivants), { scroll: false });
    });
  };

  return (
    <div className={styles.filtres}>
      {FAMILLES_TALENT.map((famille) => (
        <MenuFiltre
          key={famille}
          nom={NOM[famille]}
          couleur={COULEUR[famille]}
          choix={choix[famille]}
          valeur={filtres[famille]}
          onChoisir={(valeur) => appliquer({ ...filtres, [famille]: valeur })}
        />
      ))}
      {nombreDeFiltresTalents(filtres) > 0 && <Reinitialiser onClick={() => appliquer(AUCUN_TALENT)} />}
    </div>
  );
}
