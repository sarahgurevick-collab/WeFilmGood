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
  auteur: { nom: string | null; prenom?: string | null; photo: string | null };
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
  const [ecran, setEcran] = useState<"storypitch" | "film">("storypitch");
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
      : idStoryPitch
        ? `${VIMEO}/video/${idStoryPitch}`
        : null;
  const surStoryPitch = adresse !== null && !(ecran === "film" && film?.vimeo);

  // Sur la vidéo (maquette de Sarah, 30/12/2026) : l'étiquette, puis le titre
  // du projet et le PRÉNOM de l'auteur (« d'accord pour les trois points »).
  const surLEcran = (
    <span className={styles.surEcran}>
      <i>StoryPitch de l&apos;auteur · 2 min</i>
      <b>
        {titre}
        {auteur.prenom ? ` — ${auteur.prenom}` : ""}
      </b>
    </span>
  );

  return (
    <div className={styles.semaine}>
      {!adresse && image && (
        <div className={styles.ecran}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" className={styles.ecranFlou} />
          {surLEcran}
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
            title={`${surStoryPitch ? "StoryPitch" : "Long métrage"} — ${surStoryPitch ? titre : (film?.titre ?? titre)}`}
          />
          {surStoryPitch && !joue && (
            <>
              {surLEcran}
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
          {/* Le film à l'écran : son étiquette et le retour au StoryPitch
              dans l'écran même (maquette de Sarah, 30/12/2026). */}
          {!surStoryPitch && film && (
            <>
              <span className={styles.surEcran}>
                <i>Film offert · {film.titre} (Long métrage)</i>
              </span>
              {idStoryPitch && (
                <button type="button" className={styles.bascule} onClick={() => montrer("storypitch")}>
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 14 4 9l5-5" />
                    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
                  </svg>
                  Revoir le StoryPitch
                </button>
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

      {/* La barre au liseré doré, en deux moitiés (maquettes de Sarah du
          30/12/2026, avant et après le vote) : à gauche l'avis, les étoiles et
          le vote ; à droite le film, surprise tant qu'il n'est pas débloqué.
          Pas de trailer : il n'a plus sa place avec un film surprise (Sarah,
          30/12). */}
      {(peutVoter || film) && (
        <div className={`${styles.barreVitrine} ${styles.barreDeux} ${peutVoter && film ? "" : styles.barreSansFilm}`}>
          {peutVoter && (
            <div className={styles.coteVote}>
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
            </div>
          )}

          {film &&
            (debloque ? (
              <div className={`${styles.coteFilm} ${peutVoter ? "" : styles.coteSeul}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={film.affiche} alt="" className={styles.coteAffiche} />
                <div className={styles.coteTexte}>
                  <b>{film.titre}</b>
                  <span>
                    {film.infos}
                    {film.bio && (
                      <>
                        {" · "}
                        <button type="button" className={styles.voirBio} aria-expanded={bioOuverte} onClick={() => setBioOuverte(!bioOuverte)}>
                          Voir la bio
                        </button>
                      </>
                    )}
                  </span>
                  {film.vimeo && ecran !== "film" && (
                    <button type="button" className={styles.offert} onClick={() => montrer("film")}>
                      ▶ Découvrir le film
                    </button>
                  )}
                  <small>
                    Long métrage complet · Cadeau aux votants
                    {peutVoter && (
                      <>
                        <br />
                        Débloqué après ton vote
                      </>
                    )}
                  </small>
                </div>
              </div>
            ) : (
              <div className={`${styles.coteFilm} ${peutVoter ? "" : styles.coteSeul}`}>
                <span className={`${styles.surpriseAffiche} ${styles.coteAffiche}`} aria-hidden="true">
                  ?
                </span>
                <div className={styles.coteTexte}>
                  <b>Film surprise</b>
                  <span>Offert après ton vote</span>
                  <span className={styles.cadenas}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
                      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
                    </svg>
                    Débloqué après ton vote
                  </span>
                  <small>Long métrage complet · Cadeau aux votants</small>
                </div>
              </div>
            ))}

          {film && debloque && bioOuverte && film.bio && <p className={`${styles.bio} ${styles.barreSuite}`}>{film.bio}</p>}
          {film && !debloque && aVote && !vu && (
            <p className={`${styles.filmSous} ${styles.barreSuite}`}>Regarde le StoryPitch jusqu’au bout pour débloquer le film.</p>
          )}
        </div>
      )}
    </div>
  );
}
