import type { Metadata } from "next";
import Frise from "@/components/Frise";
import PageShell from "@/components/PageShell";
import { FESTIVALS } from "@/data/festivals";
import { nombrePhotosParFestival, photosCocheesParAnnee } from "@/lib/photos-archives";
import { createClient } from "@/lib/supabase/server";
import { etapesHistoire } from "./etapes";

export const metadata: Metadata = { title: "Notre histoire — WeFilmGood" };

/**
 * « Notre histoire » : la frise horizontale, une étape par année depuis 2012
 * (voir etapes.tsx). Les projets sélectionnés s'ouvrent par les logos des
 * festivals.
 *
 * Ce qui était sous la frise (la phrase de 2012, la visionneuse des
 * rencontres et la liste des festivals) est retiré le 13/12/2026 (Sarah :
 * « Il faut l'enlever. Cela ne fonctionne pas »). VisionneusePhotos est gardé
 * en réserve. Retour : étiquette git « notre-histoire-avant-retrait-bas ».
 */
export default async function NotreHistoirePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <PageShell enTeteAnime connecte={!!user}>
      <Frise
        etapes={etapesHistoire(await photosCocheesParAnnee(), await nombrePhotosParFestival(FESTIVALS))}
        titre="Notre histoire"
        periode="2012 — 2026"
        image="/association/rencontres/02.jpg"
        imageAlt="Un rendez-vous au pavillon de la Maison des Scénaristes, Festival de Cannes"
      />
    </PageShell>
  );
}
