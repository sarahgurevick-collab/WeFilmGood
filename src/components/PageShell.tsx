import type { ReactNode } from "react";
import { incarnationEnCours } from "@/app/admin/profils/prise-de-place";
import { createClient } from "@/lib/supabase/server";
import BandeauIncarnation from "./BandeauIncarnation";
import BarreNav from "./BarreNav";
import EnTeteAnime from "./EnTeteAnime";
import styles from "./PageShell.module.css";

export default async function PageShell({
  avantTitre,
  eyebrow,
  title,
  apresTitre,
  theme = "sombre",
  nav,
  connecte,
  enTeteAnime = false,
  barreSombre = false,
  titreCentre = false,
  children,
}: {
  /** Sur une page claire : la barre du haut garde ses couleurs sombres (04/12, Sarah : « le Menu doit rester noir »). */
  barreSombre?: boolean;
  /** Posé tout en haut du contenu, avant le titre (ex. la barre d'administration). */
  avantTitre?: ReactNode;
  eyebrow?: string;
  title?: ReactNode;
  /** Posé juste après le titre, dans la même ligne (ex. le label d'un projet). */
  apresTitre?: ReactNode;
  /** "clair" pour les pages qui se lisent longuement ou qui doivent respirer. */
  theme?: "sombre" | "clair";
  /** Onglet à marquer comme actif dans la barre de navigation. */
  nav?: "pitchotheque" | "deposer" | "favoris" | "messages" | "profil" | "lectures" | "admin";
  connecte?: boolean;
  /** true pour les pages du menu déroulant : bande blanche animée pour les visiteurs ; un membre connecté garde la barre noire. */
  enTeteAnime?: boolean;
  /** Le titre au milieu de la page (29/12, Sarah : la page d'attente du CinéCrush). */
  titreCentre?: boolean;
  children: ReactNode;
}) {
  const incarne = await incarnationEnCours();
  // Si la page ne le dit pas, on regarde nous-mêmes : une trentaine de
  // pages oubliaient de le passer, et la barre montrait « Connexion » à
  // une membre connectée (26/09).
  let estConnecte = connecte;
  if (estConnecte === undefined) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    estConnecte = Boolean(user);
  }

  // La bande blanche est celle des visiteurs (01/12, Sarah : « cette barre
  // blanche n'a plus lieu d'être une fois qu'on est connecté, il y a un
  // autre menu »). Un membre connecté garde partout la barre de la plateforme.
  const bandeBlanche = enTeteAnime && !estConnecte;

  return (
    <div className={`${styles.page} ${theme === "clair" ? "clair" : ""} ${incarne ? styles.incarnee : ""}`}>
      {incarne && <BandeauIncarnation />}
      {bandeBlanche ? (
        <EnTeteAnime connecte={false} />
      ) : (
        // « display: contents » : l'enveloppe ne change rien à la mise en page,
        // elle rend seulement ses couleurs sombres à la barre.
        <div className={barreSombre ? "sombre" : undefined} style={{ display: "contents" }}>
          <BarreNav actif={nav} connecte={estConnecte} />
        </div>
      )}
      <main className={styles.main}>
        {avantTitre}
        {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
        {title && (
          <h1 className={styles.title} style={titreCentre ? { textAlign: "center" } : undefined}>
            {title}
            {apresTitre}
          </h1>
        )}
        {children}
      </main>
    </div>
  );
}
