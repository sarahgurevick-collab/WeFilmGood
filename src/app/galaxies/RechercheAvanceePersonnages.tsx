"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import IconeComedyPitch from "@/components/IconeComedyPitch";
import MenuFiltre, { Reinitialiser } from "./MenuFiltre";
import {
  AUCUN_PERSONNAGE,
  CHOIX_PERSONNAGE,
  adressePersonnages,
  nombreDeFiltresPersonnages,
  type FamillePersonnage,
  type FiltresPersonnages,
} from "./filtres-personnages";
import styles from "./projets.module.css";

/**
 * Les filtres des personnages (13/11/2026, Sarah). Depuis le 01/01/2027, les
 * mêmes menus déroulants que les projets, à la place du cadre « Recherche
 * avancée » : un seul choix par menu, une couleur par famille.
 */
const COULEUR: Record<FamillePersonnage, string> = {
  role: styles.tagBleu,
  age: styles.tagJaune,
  importance: styles.tagVert,
  comedypitch: styles.tagRouge,
};

// « Âge » et « Genre / Profil » : les mots de Sarah (01/01/2027) ; avant, « Rôle ».
const NOM: Record<FamillePersonnage, string> = {
  role: "Genre / Profil",
  age: "Âge",
  importance: "Importance",
  comedypitch: "ComedyPitch",
};

// L'ordre demandé par Sarah le 01/01/2027 : l'âge d'abord.
const ORDRE: FamillePersonnage[] = ["age", "role", "importance", "comedypitch"];

export default function RechercheAvanceePersonnages({ filtres: filtresDeLaPage }: { filtres: FiltresPersonnages }) {
  const router = useRouter();
  const [, demarrer] = useTransition();
  // Le bouton prend son choix tout de suite, la page suit.
  const [filtres, setFiltres] = useOptimistic(filtresDeLaPage);

  const appliquer = (suivants: FiltresPersonnages) => {
    demarrer(() => {
      setFiltres(suivants);
      router.push(adressePersonnages(suivants), { scroll: false });
    });
  };

  return (
    <div className={styles.filtres}>
      {ORDRE.map((famille) => (
        <MenuFiltre
          key={famille}
          nom={NOM[famille]}
          couleur={COULEUR[famille]}
          choix={CHOIX_PERSONNAGE[famille].map((c) =>
            famille === "comedypitch"
              ? {
                  valeur: c.valeur,
                  libelle: `ComedyPitch ${c.libelle.toLowerCase()}`,
                  icone: <IconeComedyPitch etat={c.valeur === "disponible" ? "disponible" : "attendu"} taille={18} />,
                }
              : c,
          )}
          valeur={filtres[famille]}
          onChoisir={(valeur) => appliquer({ ...filtres, [famille]: valeur })}
        />
      ))}
      {nombreDeFiltresPersonnages(filtres) > 0 && <Reinitialiser onClick={() => appliquer(AUCUN_PERSONNAGE)} />}
    </div>
  );
}
