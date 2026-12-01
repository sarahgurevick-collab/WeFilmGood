"use client";

import OrbeAttente from "./OrbeAttente";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { compterRecherche, type DecompteRecherche } from "@/app/galaxies/actions";
import formStyles from "./form.module.css";
import styles from "./RechercheAccueil.module.css";

/**
 * La recherche de la page d'accueil, ouverte à tous — mais qui ne montre
 * que des NOMBRES. Aucune fiche, aucun titre, aucune logline : les
 * auteurs protègent leur travail, et certaines photos portent des droits
 * à l'image. Consulter suppose un compte professionnel.
 *
 * Le décompte vient d'une fonction de la base qui ne renvoie que des
 * totaux : le contenu ne transite jamais jusqu'au navigateur.
 */
export default function RechercheAccueil({
  placeholder = "Trouvez des projets, des talents, des personnages",
  sombre = false,
}: {
  placeholder?: string;
  /** Sur le fond noir de l'en-tête « galaxie ». */
  sombre?: boolean;
} = {}) {
  const [requete, setRequete] = useState("");
  const [decompte, setDecompte] = useState<DecompteRecherche | null>(null);
  const [enCours, setEnCours] = useState(false);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (minuteur.current) clearTimeout(minuteur.current);
    if (!requete.trim()) {
      setDecompte(null);
      setEnCours(false);
      return;
    }
    setEnCours(true);
    minuteur.current = setTimeout(async () => {
      setDecompte(await compterRecherche(requete));
      setEnCours(false);
    }, 350);
    return () => {
      if (minuteur.current) clearTimeout(minuteur.current);
    };
  }, [requete]);

  const total = decompte
    ? decompte.projets + decompte.talents + decompte.personnages
    : 0;

  return (
    <div className={`${styles.zone} ${sombre ? styles.sombre : ""}`}>
      <span className={formStyles.recherche}>
        <input
          type="search"
          className={styles.champ}
          placeholder={placeholder}
          value={requete}
          onChange={(e) => setRequete(e.target.value)}
          aria-label="Chercher dans la plateforme"
        />
      </span>

      {requete.trim() && (
        <div className={styles.reponse} aria-live="polite">
          {enCours && !decompte ? (
            <div className={styles.attente}><OrbeAttente taille={80} libelle="Recherche en cours" /></div>
          ) : total === 0 ? (
            <p className={styles.attente}>
              Aucun résultat pour «&nbsp;{requete}&nbsp;».
            </p>
          ) : (
            <>
              <ul className={styles.compteurs}>
                <li>
                  <strong>{decompte?.projets}</strong>
                  <span>projet{(decompte?.projets ?? 0) > 1 ? "s" : ""}</span>
                </li>
                <li>
                  <strong>{decompte?.talents}</strong>
                  <span>talent{(decompte?.talents ?? 0) > 1 ? "s" : ""}</span>
                </li>
                <li>
                  <strong>{decompte?.personnages}</strong>
                  <span>
                    personnage{(decompte?.personnages ?? 0) > 1 ? "s" : ""}
                  </span>
                </li>
              </ul>
            </>
          )}
        </div>
      )}

      {/* Toujours visible sous le champ ; les nombres s'affichent au-dessus. */}
      <p className={styles.appel}>
        <Link href="/connexion" className={`${formStyles.submit} ${styles.bouton}`}>
          Crée ton profil professionnel
        </Link>
      </p>
    </div>
  );
}
