"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { storypitchVu } from "./actions";
import NoteEtoiles from "./NoteEtoiles";
import styles from "./semaine.module.css";

const VIMEO = "https://player.vimeo.com";

export type FilmCadeau = {
  titre: string;
  /** « Réalisateur · 2019 ». */
  infos: string;
  realisateur: string | null;
  affiche: string;
  portrait: string | null;
  bio: string | null;
  /** L'adresse du lecteur de la bande-annonce, visible avant le vote. */
  bandeAnnonce: string | null;
  /** La vidéo du film : le serveur ne la donne qu'une fois le film débloqué. */
  vimeo: string | null;
};

/**
 * Le haut de la page CinéCrush (27/12/2026, maquette de Sarah) : un seul
 * lecteur — le StoryPitch, puis la bande-annonce ou le film dans le même
 * écran —, la note sur 5, et la ligne du long métrage offert. « Il faut avoir
 * vu le storypitch ET avoir voté pour débloquer le film cadeau » : le lecteur
 * signale la fin du StoryPitch, le serveur décide.
 */
export default function SemaineCinecrush({
  cinecrushId,
  titre,
  storypitch,
  auteur,
  vuDepart,
  noteDepart,
  peutVoter,
  debloque,
  film,
  image = null,
}: {
  /** Faux projet d'essai sans vidéo : l'image qui tient lieu de StoryPitch dans l'écran. */
  image?: string | null;
  cinecrushId: string;
  titre: string;
  storypitch: { fr: string | null; en: string | null };
  auteur: { nom: string | null; photo: string | null };
  vuDepart: boolean;
  noteDepart: number | null;
  /** L'auteur ne note pas son propre projet. */
  peutVoter: boolean;
  debloque: boolean;
  film: FilmCadeau | null;
}) {
  const routeur = useRouter();
  const cadre = useRef<HTMLIFrameElement>(null);
  const [langue, setLangue] = useState<"fr" | "en">(storypitch.fr ? "fr" : "en");
  const [ecran, setEcran] = useState<"storypitch" | "bandeAnnonce" | "film">("storypitch");
  const [joue, setJoue] = useState(false);
  const [vu, setVu] = useState(vuDepart);
  const [aVote, setAVote] = useState(noteDepart !== null);
  const [bioOuverte, setBioOuverte] = useState(false);

  const idStoryPitch = (langue === "fr" ? storypitch.fr : storypitch.en) ?? storypitch.fr ?? storypitch.en;

  const fini = useCallback(() => {
    if (vu) return;
    setVu(true);
    storypitchVu(cinecrushId)
      .then(() => routeur.refresh())
      .catch(() => {});
  }, [vu, cinecrushId, routeur]);

  // Le lecteur Vimeo prévient la page : lecture lancée, vidéo finie.
  const abonner = useCallback(() => {
    const fenetre = cadre.current?.contentWindow;
    if (!fenetre) return;
    for (const value of ["play", "ended", "timeupdate", "finish", "playProgress"]) {
      fenetre.postMessage(JSON.stringify({ method: "addEventListener", value }), VIMEO);
    }
  }, []);
  useEffect(() => {
    if (ecran !== "storypitch") return;
    const recu = (e: MessageEvent) => {
      if (e.origin !== VIMEO || e.source !== cadre.current?.contentWindow) return;
      let d: unknown = e.data;
      if (typeof d === "string") {
        try {
          d = JSON.parse(d);
        } catch {
          return;
        }
      }
      const m = d as { event?: string; data?: { percent?: number } } | null;
      if (m?.event === "ready") abonner();
      else if (m?.event === "play") setJoue(true);
      // Vimeo répond avec ses anciens noms, « finish » et « playProgress »
      // (constaté le 29/12 dans Chrome) ; les nouveaux sont gardés au cas où.
      else if (m?.event === "ended" || m?.event === "finish") fini();
      else if ((m?.event === "timeupdate" || m?.event === "playProgress") && (m.data?.percent ?? 0) >= 0.98) fini();
    };
    window.addEventListener("message", recu);
    abonner();
    return () => window.removeEventListener("message", recu);
  }, [ecran, abonner, fini]);

  const montrer = (e: typeof ecran) => {
    setEcran(e);
    setJoue(false);
  };

  const adresse =
    ecran === "film" && film?.vimeo
      ? // Le film d'essai peut être sur YouTube (0515, « yt: » + son numéro).
        film.vimeo.startsWith("yt:")
        ? `https://www.youtube-nocookie.com/embed/${film.vimeo.slice(3)}?rel=0`
        : `${VIMEO}/video/${film.vimeo}`
      : ecran === "bandeAnnonce" && film?.bandeAnnonce
        ? film.bandeAnnonce
        : idStoryPitch
          ? `${VIMEO}/video/${idStoryPitch}`
          : null;
  const surStoryPitch = adresse !== null && !(ecran === "film" && film?.vimeo) && !(ecran === "bandeAnnonce" && film?.bandeAnnonce);

  return (
    <div className={styles.semaine}>
      {!adresse && image && (
        <div className={styles.ecran}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" className={styles.ecranFlou} />
          <span className={styles.surEcran}>StoryPitch de l&apos;auteur (2 min)</span>
          {auteur.nom && (
            <span className={styles.auteur}>
              {auteur.photo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={auteur.photo} alt="" />
              )}
              <b>{auteur.nom}</b>
            </span>
          )}
        </div>
      )}
      {adresse && (
        <div className={styles.ecran}>
          <iframe
            key={adresse}
            ref={surStoryPitch ? cadre : undefined}
            src={adresse}
            onLoad={surStoryPitch ? abonner : undefined}
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            title={`${surStoryPitch ? "StoryPitch" : ecran === "film" ? "Long métrage" : "Bande-annonce"} — ${surStoryPitch ? titre : (film?.titre ?? titre)}`}
          />
          {surStoryPitch && !joue && (
            <>
              <span className={styles.surEcran}>StoryPitch de l&apos;auteur (2 min)</span>
              {auteur.nom && (
                <span className={styles.auteur}>
                  {auteur.photo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={auteur.photo} alt="" />
                  )}
                  <b>{auteur.nom}</b>
                </span>
              )}
            </>
          )}
          {surStoryPitch && storypitch.fr && storypitch.en && (
            <button
              type="button"
              className={styles.langue}
              title={langue === "fr" ? "Voir la version anglaise" : "Voir la version française"}
              onClick={() => {
                setLangue(langue === "fr" ? "en" : "fr");
                setJoue(false);
              }}
            >
              {langue === "fr" ? "FR" : "EN"}
            </button>
          )}
        </div>
      )}

      {/* Une seule barre au liseré doré (image de Sarah, 29/12/2026 ; « Oui, la
          même barre » pour les membres) : le film, les étoiles, le vote. Tant
          que le film n'est pas débloqué, il reste une surprise. */}
      {(peutVoter || film) && (
        <div className={`${styles.barreVitrine} ${peutVoter && film ? "" : styles.barreSansFilm}`}>
          {film &&
            (debloque ? (
              <div className={styles.surprise}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={film.portrait ?? film.affiche} alt="" className={film.portrait ? styles.filmPortrait : styles.filmAffiche} />
                <div className={styles.filmTexte}>
                  <b>{film.portrait && film.realisateur ? film.realisateur : film.titre}</b>
                  <span>
                    {film.portrait && film.realisateur ? film.titre : film.infos}
                    {film.bio && (
                      <>
                        {" · "}
                        <button type="button" className={styles.voirBio} aria-expanded={bioOuverte} onClick={() => setBioOuverte(!bioOuverte)}>
                          Voir la bio
                        </button>
                      </>
                    )}
                  </span>
                </div>
              </div>
            ) : (
              <div className={styles.surprise}>
                <span className={styles.surpriseAffiche} aria-hidden="true">
                  ?
                </span>
                <span className={styles.surpriseTexte}>
                  <b>Film surprise</b>
                  <span>Offert après ton vote</span>
                </span>
              </div>
            ))}

          {peutVoter && (
            <NoteEtoiles
              cinecrushId={cinecrushId}
              depart={noteDepart}
              avecFilm={film !== null}
              verrouille={!vu && !!(storypitch.fr || storypitch.en)}
              apresVote={() => {
                setAVote(true);
                routeur.refresh();
              }}
            />
          )}

          {film && debloque && (
            // Sans les étoiles (l'auteur du projet), les boutons tiennent sur la ligne du film.
            <div className={peutVoter ? styles.barreSuite : styles.barreSuiteEnLigne}>
              <div className={styles.filmBoutons}>
                {ecran !== "storypitch" && idStoryPitch && (
                  <button type="button" className={styles.rond} onClick={() => montrer("storypitch")}>
                    StoryPitch
                  </button>
                )}
                {film.bandeAnnonce && ecran !== "bandeAnnonce" && (
                  <button type="button" className={styles.rond} onClick={() => montrer("bandeAnnonce")}>
                    ▶ Voir le trailer
                  </button>
                )}
                {film.vimeo && ecran !== "film" && (
                  <button type="button" className={styles.offert} onClick={() => montrer("film")}>
                    ▶ Film offert
                  </button>
                )}
              </div>
              <p className={styles.filmSous}>Long métrage complet · Cadeau aux votants</p>
            </div>
          )}
          {film && debloque && bioOuverte && film.bio && <p className={`${styles.bio} ${styles.barreSuite}`}>{film.bio}</p>}
          {film && !debloque && aVote && !vu && (
            <p className={`${styles.filmSous} ${styles.barreSuite}`}>Regarde le StoryPitch jusqu’au bout pour débloquer le film.</p>
          )}
        </div>
      )}
    </div>
  );
}
