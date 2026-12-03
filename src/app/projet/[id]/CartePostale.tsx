"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Caveat } from "next/font/google";
import styles from "./CartePostale.module.css";

const caveat = Caveat({ subsets: ["latin"], weight: ["500", "600"] });

const MESSAGES: Record<string, string> = {
  adresse: "Cette adresse email n'est pas valide.",
  prenom: "Indiquez le prénom du destinataire.",
  plafond: "Dix envois par jour au plus : réessayez demain.",
  lien: "Créez d'abord un lien de partage.",
  envoi: "L'email n'est pas parti. Réessayez dans un instant.",
  erreur: "L'envoi a échoué. Réessayez dans un instant.",
};

const ADRESSE = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;
const MOT_MAX = 500;

type Etat = { resultat: string; n: number };

type Props = {
  projectId: string;
  titre: string;
  /** L'image du projet, pour le recto de la carte. */
  image: string | null;
  /** L'adresse du compte, proposée pour la réponse. */
  adresseReponse: string;
  action: (avant: Etat, formData: FormData) => Promise<Etat>;
};

/**
 * La carte postale (03/12/2026, Sarah, d'après « Die Cut Postcard »,
 * 21st.dev) : le porteur envoie le lien de partage de son projet par
 * email sans sortir du site. Il écrit au dos — un mot à gauche, le
 * destinataire à droite, sous le timbre — puis la carte se retourne sur
 * l'image du projet et s'envole.
 */
export default function CartePostale({ projectId, titre, image, adresseReponse, action }: Props) {
  const [etat, envoi] = useActionState(action, { resultat: "", n: 0 });
  const [email, setEmail] = useState("");
  const [prenom, setPrenom] = useState("");
  const [mot, setMot] = useState("");
  const [reponse, setReponse] = useState(adresseReponse);
  const [erreur, setErreur] = useState("");
  const [recto, setRecto] = useState(false);
  const [enVol, setEnVol] = useState(false);
  const [enAttente, setEnAttente] = useState(false);
  const [reecrire, setReecrire] = useState(true);
  const [jour, setJour] = useState("");
  const carte = useRef<HTMLDivElement | null>(null);
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setJour(new Date().toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }));
    return () => {
      if (minuterie.current) clearTimeout(minuterie.current);
    };
  }, []);

  // La réponse du serveur est arrivée.
  useEffect(() => {
    if (etat.n) setEnAttente(false);
  }, [etat.n]);

  const termine = !enVol && !enAttente;
  const envoyee = termine && etat.resultat === "ok" && !reecrire;
  // Un refus du serveur : la carte revient, côté écriture.
  useEffect(() => {
    if (termine && etat.resultat && etat.resultat !== "ok") setRecto(false);
  }, [termine, etat.resultat, etat.n]);

  const secouer = (message: string) => {
    setErreur(message);
    setRecto(false);
    carte.current?.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-8px) rotate(-.6deg)", offset: 0.2 },
        { transform: "translateX(7px) rotate(.5deg)", offset: 0.5 },
        { transform: "translateX(-3px)", offset: 0.8 },
        { transform: "translateX(0)" },
      ],
      { duration: 450, easing: "cubic-bezier(.3,1.6,.5,1)" },
    );
  };

  const envoyer = (e: React.FormEvent<HTMLFormElement>) => {
    if (enVol || enAttente) {
      e.preventDefault();
      return;
    }
    const refus = !prenom.trim()
      ? MESSAGES.prenom
      : !ADRESSE.test(email.trim())
        ? MESSAGES.adresse
        : reponse.trim() && !ADRESSE.test(reponse.trim())
          ? MESSAGES.adresse
          : "";
    if (refus) {
      e.preventDefault();
      secouer(refus);
      return;
    }
    setErreur("");
    setReecrire(false);
    setEnAttente(true);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    // La carte se retourne sur l'image, puis s'envole.
    setRecto(true);
    setEnVol(true);
    minuterie.current = setTimeout(() => setEnVol(false), 2100);
  };

  const recommencer = () => {
    setEmail("");
    setPrenom("");
    setMot("");
    setRecto(false);
    setReecrire(true);
  };

  const message = erreur || (termine && etat.resultat && etat.resultat !== "ok" ? (MESSAGES[etat.resultat] ?? "") : "");

  if (envoyee) {
    return (
      <div className={styles.cadre}>
        <div className={styles.envoyee} role="status">
          <h3 className={caveat.className}>Carte postale envoyée.</h3>
          <button type="button" className={styles.encore} onClick={recommencer}>
            Envoyer une autre carte
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.cadre}>
      <form action={envoi} onSubmit={envoyer} noValidate className={styles.scene} data-vol={enVol ? "" : undefined} data-attente={!enVol && enAttente ? "" : undefined}>
        <input type="hidden" name="project_id" value={projectId} />
        <div ref={carte} className={styles.carte} data-recto={recto ? "" : undefined}>
          {/* Le dos : on y écrit. */}
          <div className={styles.dos} inert={recto}>
            <div className={`${styles.gauche} ${caveat.className}`}>
              <textarea
                name="mot"
                className={styles.mot}
                value={mot}
                onChange={(e) => setMot(e.target.value.slice(0, MOT_MAX))}
                maxLength={MOT_MAX}
                placeholder="Un mot personnel (facultatif)"
                aria-label="Un mot personnel (facultatif)"
              />
              <span className={styles.compte}>
                {mot.length}/{MOT_MAX}
              </span>
            </div>
            <div className={styles.droite}>
              <div className={styles.affranchi} aria-hidden>
                <svg className={styles.cachet} viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="46" />
                  <circle cx="50" cy="50" r="30" />
                  <path id="arc-cachet" d="M 50 50 m -38 0 a 38 38 0 1 1 76 0" fill="none" stroke="none" />
                  <text>
                    <textPath href="#arc-cachet" startOffset="50%" textAnchor="middle">
                      WEFILMGOOD
                    </textPath>
                  </text>
                  <text x="50" y="54" textAnchor="middle" className={styles.cachetDate}>
                    {jour}
                  </text>
                </svg>
                <div className={styles.timbre}>
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M2 12.5L22 4l-6.5 17-4-7.5z" />
                  </svg>
                  WeFilmGood
                </div>
              </div>
              <label className={styles.champ}>
                <span>Prénom</span>
                <input type="text" name="prenom" value={prenom} onChange={(e) => setPrenom(e.target.value)} maxLength={60} autoComplete="off" />
              </label>
              <label className={styles.champ}>
                <span>Adresse email du destinataire</span>
                <input type="email" name="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
              </label>
              <label className={styles.champ}>
                <span>Adresse pour la réponse</span>
                <input type="email" name="reponse" value={reponse} onChange={(e) => setReponse(e.target.value)} autoComplete="email" />
              </label>
              <div className={styles.pied}>
                <span className={styles.erreur} role="alert">
                  {message}
                </span>
                <button type="submit" className={styles.envoyer}>
                  Envoyer
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
                    <path d="M2.5 11.5L21 3.5l-6 17-3.6-6.8z" />
                    <path d="M11.4 13.7L21 3.5" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
          {/* Le recto : l'image du projet. */}
          <div className={styles.recto} aria-hidden={!recto}>
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt="" />
            ) : null}
            <p className={`${styles.titre} ${caveat.className}`}>{titre}</p>
          </div>
        </div>
        <button type="button" className={styles.retourner} onClick={() => setRecto((r) => !r)} aria-label="Retourner la carte" title="Retourner la carte">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
            <path d="M21 3v5h-5" />
            <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
            <path d="M3 21v-5h5" />
          </svg>
        </button>
      </form>
    </div>
  );
}
