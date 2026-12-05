"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Caveat } from "next/font/google";
import { envol } from "@/lib/avion-papier";
import formStyles from "@/components/form.module.css";
import styles from "./LettreInvitation.module.css";

const caveat = Caveat({ subsets: ["latin"], weight: ["500", "600"] });

const ROUGE = "#da2c25";

/** Les messages du formulaire d'invitation (libellés du 20/10 et du 25/11). */
const MESSAGES: Record<string, string> = {
  adresse: "Cette adresse email n'est pas valide.",
  metier: "Choisis un métier.",
  deja: "Cette personne est déjà dans l'équipe, ou déjà invitée.",
  plafond: "Dix invitations par jour au plus : réessaie demain.",
  envoi: "L'invitation est enregistrée, mais l'email n'est pas parti. Réessaie dans un instant.",
  erreur: "L'invitation a échoué. Réessaie dans un instant.",
};

const ADRESSE = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;

/** Coupe un texte en lignes qui tiennent dans la largeur donnée. */
function couper(c: CanvasRenderingContext2D, texte: string, largeur: number) {
  const lignes: string[] = [];
  let ligne = "";
  for (const mot of texte.split(/\s+/).filter(Boolean)) {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (c.measureText(essai).width > largeur && ligne) {
      lignes.push(ligne);
      ligne = mot;
    } else ligne = essai;
  }
  if (ligne) lignes.push(ligne);
  return lignes;
}

/**
 * La photo de la lettre telle qu'elle est remplie : c'est elle qui se plie.
 * Chaque élément marqué `data-encre` est redessiné là où il se trouve.
 */
function dessinerLettre(carte: HTMLElement, cadre: DOMRect, dpr: number) {
  const W = cadre.width;
  const H = cadre.height;
  const cv = document.createElement("canvas");
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  const c = cv.getContext("2d");
  if (!c) return cv;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = "#fbf9f4";
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < (W * H) / 18; i++) {
    c.fillStyle = Math.random() < 0.5 ? "rgba(120,100,70,.05)" : "rgba(255,255,255,.6)";
    c.fillRect(Math.random() * W, Math.random() * H, 1, 1);
  }
  carte.querySelectorAll<HTMLElement>("[data-encre]").forEach((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const x = r.left - cadre.left;
    const y = r.top - cadre.top;
    if (el.dataset.encre === "timbre") {
      c.fillStyle = "#fff";
      c.fillRect(x - 3, y - 3, r.width + 6, r.height + 6);
      c.fillStyle = ROUGE;
      c.fillRect(x, y, r.width, r.height);
      c.fillStyle = "rgba(255,255,255,.94)";
      const cx = x + r.width / 2;
      const cy = y + r.height * 0.42;
      const k = r.width * 0.28;
      c.beginPath();
      c.moveTo(cx - k, cy + k * 0.2);
      c.lineTo(cx + k, cy - k * 0.6);
      c.lineTo(cx - k * 0.1, cy + k * 0.7);
      c.closePath();
      c.fill();
      c.font = `700 ${r.width * 0.15}px ${cs.fontFamily}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("WeFilmGood", cx, y + r.height * 0.84, r.width - 4);
      return;
    }
    const champ = el instanceof HTMLInputElement || el instanceof HTMLSelectElement;
    let texte =
      el instanceof HTMLInputElement
        ? el.value
        : el instanceof HTMLSelectElement
          ? el.value
            ? (el.selectedOptions[0]?.text ?? "")
            : ""
          : (el.textContent ?? "");
    if (cs.textTransform === "uppercase") texte = texte.toUpperCase();
    if (champ) {
      c.strokeStyle = "rgba(29,36,51,.22)";
      c.lineWidth = 1.5;
      c.setLineDash([4, 3]);
      c.beginPath();
      c.moveTo(x, y + r.height - 1);
      c.lineTo(x + r.width, y + r.height - 1);
      c.stroke();
      c.setLineDash([]);
    }
    if (!texte.trim()) return;
    c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    c.fillStyle = cs.color;
    c.textBaseline = "middle";
    const droite = cs.textAlign === "right" || cs.textAlign === "end";
    c.textAlign = droite ? "right" : "left";
    const px = droite ? x + r.width - 2 : x + (champ ? 2 : 0);
    if (champ) {
      c.fillText(texte, px, y + r.height / 2, r.width - 4);
      return;
    }
    const hauteur = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
    couper(c, texte, r.width + 1).forEach((l, i) => c.fillText(l, px, y + hauteur * (i + 0.5)));
  });
  return cv;
}

type Props = {
  projectId: string;
  titre: string;
  porteur: string | null;
  /** L'adresse du compte, proposée pour la réponse. */
  adresseReponse: string;
  metiers: { slug: string; label_fr: string }[];
  action: (avant: Etat, formData: FormData) => Promise<Etat>;
};

type Etat = { resultat: string; n: number };

/**
 * L'invitation d'un talent en lettre (03/12/2026, Sarah) : le porteur
 * remplit la feuille, clique « Inviter », et la feuille se plie en avion et
 * s'envole pendant que l'invitation part. Mêmes champs et mêmes messages
 * que le formulaire du 20/10 ; en plus, l'adresse pour la réponse, déjà
 * remplie avec celle du compte.
 */
export default function LettreInvitation({ projectId, titre, porteur, adresseReponse, metiers, action }: Props) {
  const [etat, envoi] = useActionState(action, { resultat: "", n: 0 });
  const resultat = etat.resultat;
  const [email, setEmail] = useState("");
  const [prenom, setPrenom] = useState("");
  const [metier, setMetier] = useState("");
  const [reponse, setReponse] = useState(adresseReponse);
  const [erreur, setErreur] = useState("");
  const [enVol, setEnVol] = useState(false);
  const [enAttente, setEnAttente] = useState(false);
  const [reecrire, setReecrire] = useState(false);
  const [jour, setJour] = useState("");
  // La lettre reste pliée tant qu'on n'a pas cliqué « Invite-le ! » (03/12, Sarah).
  const [ouverte, setOuverte] = useState(false);
  const papier = useRef<HTMLFormElement | null>(null);
  const arret = useRef<null | (() => void)>(null);

  useEffect(() => {
    setJour(new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }));
    return () => arret.current?.();
  }, []);

  // La réponse du serveur est arrivée.
  useEffect(() => {
    if (etat.n) setEnAttente(false);
  }, [etat.n]);

  const secouer = (message: string) => {
    setErreur(message);
    papier.current?.animate(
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
    const refus = !ADRESSE.test(email.trim())
      ? MESSAGES.adresse
      : !metier
        ? MESSAGES.metier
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
    const carte = papier.current;
    if (!carte || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const cadre = carte.getBoundingClientRect();
    const photo = dessinerLettre(carte, cadre, Math.min(2, window.devicePixelRatio || 1));
    setEnVol(true);
    // L'avion vole sur fond noir (05/12, Sarah : « l'animation peut se faire sur fond noir ? ») :
    // un voile noir sous l'avion, qui s'efface quand il est parti.
    const nuit = document.createElement("div");
    nuit.style.cssText =
      "position:fixed;inset:0;z-index:2147482999;background:#000;opacity:0;transition:opacity .35s;pointer-events:none";
    document.body.appendChild(nuit);
    requestAnimationFrame(() => {
      nuit.style.opacity = "1";
    });
    const eteindre = () => {
      nuit.style.opacity = "0";
      window.setTimeout(() => nuit.remove(), 400);
    };
    const arreter = envol(cadre, photo, () => {
      eteindre();
      setEnVol(false);
    });
    arret.current = () => {
      arreter();
      nuit.remove();
    };
  };

  const termine = !enVol && !enAttente;
  const envoyee = termine && resultat === "ok" && !reecrire;
  const message = erreur || (termine && resultat && resultat !== "ok" ? (MESSAGES[resultat] ?? "") : "");

  const recommencer = () => {
    setEmail("");
    setPrenom("");
    setMetier("");
    setReecrire(true);
  };

  if (!ouverte) {
    return (
      <div className={styles.appel}>
        <p>Un talent connecté à ton projet n&apos;est pas inscrit sur WeFilmGood&nbsp;?</p>
        <button type="button" className={formStyles.submit} onClick={() => setOuverte(true)}>
          Invite-le&nbsp;!
        </button>
      </div>
    );
  }

  // La croix × pour refermer la lettre sans inviter personne (05/12, Sarah :
  // « si j'ai personne à inviter, je ne peux pas refermer la carte »).
  const refermer = () => {
    if (enVol || enAttente) return;
    setErreur("");
    if (envoyee) recommencer();
    setOuverte(false);
  };

  return (
    <div className={styles.cadre}>
      <div className={styles.haut}>
        <button type="button" className={styles.fermer} onClick={refermer} aria-label="Fermer">
          ×
        </button>
      </div>
      {envoyee ? (
        <div className={styles.envoyee} role="status">
          <div className={styles.points} aria-hidden>
            <i />
            <i />
            <i />
          </div>
          <h3 className={caveat.className}>Invitation envoyée.</h3>
          <button type="button" className={styles.encore} onClick={recommencer}>
            Ajouter un talent
          </button>
        </div>
      ) : (
        <form
          ref={papier}
          action={envoi}
          onSubmit={envoyer}
          className={styles.papier}
          data-cache={enVol || enAttente ? "" : undefined}
          noValidate
        >
          <input type="hidden" name="project_id" value={projectId} />
          <div className={styles.date} data-encre>
            {jour || " "}
          </div>
          <div className={styles.timbre} data-encre="timbre" aria-hidden>
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M2 12.5L22 4l-6.5 17-4-7.5z" />
            </svg>
            WeFilmGood
          </div>
          <p className={`${styles.main} ${caveat.className}`} data-encre>
            Connaissez-vous le projet « {titre} »{porteur ? ` de ${porteur}` : ""} ?
          </p>
          <label className={styles.champ}>
            <span data-encre>Adresse email</span>
            <input type="email" name="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" data-encre />
          </label>
          <div className={styles.rang}>
            <label className={styles.champ}>
              <span data-encre>Prénom (facultatif)</span>
              <input type="text" name="prenom" value={prenom} onChange={(e) => setPrenom(e.target.value)} maxLength={60} autoComplete="off" data-encre />
            </label>
            <label className={styles.champ}>
              <span data-encre>Métier sur ce projet</span>
              <select name="metier" value={metier} onChange={(e) => setMetier(e.target.value)} data-encre>
                <option value="" disabled>
                  Choisir
                </option>
                {metiers.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {m.label_fr}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className={`${styles.signature} ${caveat.className}`} data-encre>
            Vous êtes attendu !
          </p>
          <label className={styles.champ}>
            <span data-encre>Adresse pour la réponse</span>
            <input type="email" name="reponse" value={reponse} onChange={(e) => setReponse(e.target.value)} autoComplete="email" data-encre />
          </label>
          <div className={styles.pied}>
            <span className={styles.erreur} role="alert">
              {message}
            </span>
            <button type="submit" className={styles.inviter}>
              Inviter
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
                <path d="M2.5 11.5L21 3.5l-6 17-3.6-6.8z" />
                <path d="M11.4 13.7L21 3.5" />
              </svg>
            </button>
          </div>
        </form>
      )}
      {(enVol || enAttente) && !envoyee && (
        <div className={styles.attente} aria-hidden>
          <div className={styles.points}>
            <i />
            <i />
            <i />
          </div>
        </div>
      )}
    </div>
  );
}
