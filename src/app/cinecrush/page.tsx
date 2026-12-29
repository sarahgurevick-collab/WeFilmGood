import type { Metadata } from "next";
import CaseEmailAvion from "@/components/CaseEmailAvion";
import { CINECRUSH_MESSAGE_ATTENTE, CINECRUSH_OUVERT } from "@/lib/cinecrush-ouvert";
import { createClient } from "@/lib/supabase/server";
import styles from "./cinecrush.module.css";
import Tableau, { type ParamsTableau } from "./slate/Tableau";

export const metadata: Metadata = { title: "CinéCrush — WeFilmGood" };

/**
 * La page « CinéCrush » du Menu (29/12/2026, Sarah : « elle remplace la page
 * CinéCrush actuelle. Elle porte le nom de CinéCrush mais aurait un double
 * emploi ») : le tableau du mois. Pendant le mois, le projet de la semaine en
 * vedette et les autres projets du mois ; le mois fini, le palmarès figé ;
 * les mois passés par ?mois=. La page de vote est à /cinecrush/semaine.
 *
 * Avant le lancement, le visiteur sans compte garde le texte d'attente de
 * Sarah et la case « Rejoins les CinéFans », comme sur l'ancienne page.
 */
export default async function CineCrushPage({ searchParams }: { searchParams: Promise<ParamsTableau> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const attente = !CINECRUSH_OUVERT && (!user || params.apercu === "1");
  return (
    <Tableau
      params={params}
      enDirect
      titre="CinéCrush"
      titreCentre={attente}
      haut={
        attente &&
        CINECRUSH_MESSAGE_ATTENTE.map((paragraphe) => (
          <p key={paragraphe} className={`${styles.intro} ${styles.introCentre}`}>
            {paragraphe}
          </p>
        ))
      }
      bas={
        attente && (
          <div className={styles.caseCentre}>
            <span id="rejoindre" />
            <CaseEmailAvion
              label={
                <>
                  Rejoins
                  <br />
                  les CinéFans
                </>
              }
              avionAttend
              exemple="rejoinsnous@exemple.com"
              next="/cinecrush"
              hauteur={56}
              lettre={0.27}
              cinefan
              fete
              aGauche
            />
          </div>
        )
      }
    />
  );
}
