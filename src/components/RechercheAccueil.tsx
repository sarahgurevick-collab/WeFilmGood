"use client";

import OrbeAttente from "./OrbeAttente";
import { useEffect, useRef, useState } from "react";
import { compterRecherche, type DecompteRecherche } from "@/app/galaxies/actions";
import { exemplesDeRecherche, type ExempleRecherche } from "@/app/galaxies/exemples-recherche";
import formStyles from "./form.module.css";
import styles from "./RechercheAccueil.module.css";

/** Le rythme de la démonstration, en millisecondes. */
const PAR_LETTRE = 110;
const PAUSE_SUR_LE_MOT = 2000;
const PAUSE_ENTRE_DEUX = 500;

/**
 * La recherche de la page d'accueil, ouverte à tous — mais qui ne montre
 * que des NOMBRES. Aucune fiche, aucun titre, aucune logline : les
 * auteurs protègent leur travail, et certaines photos portent des droits
 * à l'image. Consulter suppose un compte professionnel.
 *
 * Le décompte vient d'une fonction de la base qui ne renvoie que des
 * totaux : le contenu ne transite jamais jusqu'au navigateur.
 *
 * Tant que le visiteur n'a pas touché au champ, celui-ci tape tout seul
 * des exemples (01/12, Sarah) : un mot au hasard, ses nombres — déjà
 * comptés, donc affichés sans attente —, deux secondes, puis un autre.
 * Dès qu'il clique dans le champ, la démonstration s'efface et lui
 * laisse la place ; elle reprend s'il le quitte sans rien avoir écrit.
 */
export default function RechercheAccueil({
  placeholder = "Trouvez des projets, des talents, des personnages",
  sombre = false,
  centre = false,
}: {
  placeholder?: string;
  /** Sur le fond noir de l'en-tête « galaxie ». */
  sombre?: boolean;
  /** Au milieu de la page, les nombres centrés sous le champ. */
  centre?: boolean;
} = {}) {
  const [requete, setRequete] = useState("");
  const [decompte, setDecompte] = useState<DecompteRecherche | null>(null);
  const [enCours, setEnCours] = useState(false);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Le visiteur a pris la main : plus de démonstration. */
  const [touche, setTouche] = useState(false);
  const [exemples, setExemples] = useState<ExempleRecherche[]>([]);
  const [demo, setDemo] = useState<{ texte: string; decompte: DecompteRecherche | null }>({
    texte: "",
    decompte: null,
  });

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

  // Les exemples et leurs nombres. Juste après un redémarrage du site ils
  // ne sont pas encore comptés : on redemande toutes les six secondes.
  useEffect(() => {
    let fini = false;
    let essais = 0;
    let attente: ReturnType<typeof setTimeout> | undefined;
    const charger = async () => {
      const recus = await exemplesDeRecherche().catch(() => [] as ExempleRecherche[]);
      if (fini) return;
      if (recus.length) setExemples(recus);
      else if (++essais < 15) attente = setTimeout(charger, 6000);
    };
    charger();
    return () => {
      fini = true;
      clearTimeout(attente);
    };
  }, []);

  // La démonstration : taper un mot, montrer ses nombres, recommencer.
  useEffect(() => {
    if (touche || exemples.length === 0) return;
    let arrete = false;
    let attente: ReturnType<typeof setTimeout> | undefined;
    const attendre = (ms: number) =>
      new Promise<void>((suite) => {
        attente = setTimeout(suite, ms);
      });
    // Qui a demandé moins d'animations voit le mot arriver d'un coup.
    const sansFrappe = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      let dernier = -1;
      while (!arrete) {
        let i = Math.floor(Math.random() * exemples.length);
        if (exemples.length > 1 && i === dernier) i = (i + 1) % exemples.length;
        dernier = i;
        const { mot, ...nombres } = exemples[i];
        if (!sansFrappe) {
          for (let n = 1; n <= mot.length && !arrete; n++) {
            setDemo({ texte: mot.slice(0, n), decompte: null });
            await attendre(PAR_LETTRE);
          }
        }
        if (arrete) break;
        setDemo({ texte: mot, decompte: nombres });
        await attendre(PAUSE_SUR_LE_MOT);
        if (arrete) break;
        setDemo({ texte: "", decompte: null });
        await attendre(PAUSE_ENTRE_DEUX);
      }
    })();

    return () => {
      arrete = true;
      clearTimeout(attente);
      setDemo({ texte: "", decompte: null });
    };
  }, [touche, exemples]);

  const enDemo = !touche && exemples.length > 0;
  const texte = enDemo ? demo.texte : requete;
  const nombres = enDemo ? demo.decompte : decompte;
  const total = nombres ? nombres.projets + nombres.talents + nombres.personnages : 0;

  return (
    <div className={`${styles.zone} ${sombre ? styles.sombre : ""} ${centre ? styles.centre : ""}`}>
      <span className={formStyles.recherche}>
        <input
          type="search"
          className={styles.champ}
          // Pendant la démonstration, pas de phrase grise entre deux mots.
          placeholder={enDemo ? "" : placeholder}
          value={texte}
          onFocus={() => setTouche(true)}
          onBlur={() => {
            if (!requete.trim()) setTouche(false);
          }}
          onChange={(e) => {
            setTouche(true);
            setRequete(e.target.value);
          }}
          aria-label="Chercher dans la plateforme"
        />
      </span>

      {/* La place des nombres est gardée : la page ne bouge pas quand ils
          apparaissent et disparaissent. */}
      <div className={styles.reponse} aria-live={enDemo ? "off" : "polite"}>
        {!texte.trim() || (enDemo && !nombres) ? null : enCours && !nombres ? (
          <div className={styles.attente}>
            <OrbeAttente taille={80} libelle="Recherche en cours" />
          </div>
        ) : total === 0 ? (
          <p className={styles.attente}>Aucun résultat pour «&nbsp;{texte}&nbsp;».</p>
        ) : (
          <ul className={styles.compteurs}>
            <li>
              <strong>{nombres?.projets}</strong>
              <span>projet{(nombres?.projets ?? 0) > 1 ? "s" : ""}</span>
            </li>
            <li>
              <strong>{nombres?.talents}</strong>
              <span>talent{(nombres?.talents ?? 0) > 1 ? "s" : ""}</span>
            </li>
            <li>
              <strong>{nombres?.personnages}</strong>
              <span>personnage{(nombres?.personnages ?? 0) > 1 ? "s" : ""}</span>
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}
