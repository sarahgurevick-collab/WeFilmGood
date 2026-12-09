"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { enregistrerReponsesCineMatch, quitterCineMatch } from "@/app/profil/actions-en-ligne";
import profilStyles from "@/app/profil/profil.module.css";
import ChampLibre from "./ChampLibre";
import { TEXTES } from "./textes";
import t from "./tambour.module.css";

/**
 * Les vingt questions de CinéMatch en tambour (06/12/2026, Sarah : « on sait
 * qu'il y a 20 questions et on les découvre au fur et à mesure », « Oui, le
 * tambour »). La question en cours est nette entre deux traits, ses
 * voisines floues ; on fait tourner au pouce, de haut en bas. Les deux
 * flèches sont en bas, petites : « c'est du dépannage ».
 *
 * Choisir dans la liste fait tourner seul ; le champ « ou autre chose… »
 * garde les réponses des autres talents, et l'on passe ensuite à la
 * question suivante en faisant glisser ou avec la flèche du bas.
 *
 * Deux usages :
 *  - dans un formulaire (page CinéMatch du Menu, visiteurs, ancien bloc du
 *    profil) : les vingt champs gardent leurs noms et partent avec
 *    « Enregistrer » ;
 *  - `auto` (ligne CinéMatch de « Mon profil ») : chaque réponse
 *    s'enregistre en passant à la suivante, et le verrou se pose quand on
 *    referme la ligne ou qu'on quitte la page (« Oui, à la fermeture »).
 */

export type QuestionTambour = {
  key: string;
  label: string;
  /** Une question sans liste (le dîner avec l'hôte idéal) : le champ libre seul. */
  libre: boolean;
  options: { slug: string; label: string }[];
  suggestions: string[];
  liste: string;
  texteLibre: string;
  verrouillee: boolean;
  matchee: boolean;
};

type Valeurs = { liste: string; libre: string };

const HAUTEUR = 56;
const SEUIL_GLISSE = 24;

export default function TambourCineMatch({
  questions,
  auto = false,
  apresFermeture,
}: {
  questions: QuestionTambour[];
  auto?: boolean;
  /** Mode `auto` : appelé une fois les réponses enregistrées et le verrou posé. */
  apresFermeture?: () => void;
}) {
  const boite = useRef<HTMLDivElement>(null);
  const premiere = Math.max(
    0,
    questions.findIndex((q) => !q.liste && !q.texteLibre && !q.verrouillee),
  );
  const [cran, setCran] = useState(premiere);
  const [repondues, setRepondues] = useState<boolean[]>(() => questions.map((q) => !!(q.liste || q.texteLibre)));
  const [refus, setRefus] = useState("");

  /** Ce que contiennent les champs d'une question, lu dans la page. */
  const lire = useCallback((noeud: HTMLElement | null, key: string): Valeurs => {
    const liste = noeud?.querySelector<HTMLSelectElement>(`select[name="q_${key}"]`)?.value ?? "";
    const libre = noeud?.querySelector<HTMLInputElement>(`input[name="q_${key}_autre"]`)?.value ?? "";
    return { liste: liste.trim(), libre: libre.trim() };
  }, []);

  const relire = useCallback(() => {
    const noeud = boite.current;
    setRepondues(questions.map((q) => {
      const v = lire(noeud, q.key);
      return !!(v.liste || v.libre);
    }));
  }, [questions, lire]);

  // ---------------------------------------------------------- Enregistrement (mode auto)
  const sauves = useRef<Record<string, string>>(
    Object.fromEntries(questions.map((q) => [q.key, `${q.liste}|${q.texteLibre}`])),
  );
  const file = useRef<Promise<unknown>>(Promise.resolve());
  const attente = useRef<number | null>(null);

  const aEnvoyer = useCallback(
    (noeud: HTMLElement | null) =>
      questions
        .filter((q) => !q.verrouillee)
        .map((q) => ({ cle: q.key, ...lire(noeud, q.key) }))
        .filter((r) => sauves.current[r.cle] !== `${r.liste}|${r.libre}`),
    [questions, lire],
  );

  const enregistrer = useCallback(() => {
    if (!auto) return;
    if (attente.current) {
      window.clearTimeout(attente.current);
      attente.current = null;
    }
    const reponses = aEnvoyer(boite.current);
    if (!reponses.length) return;
    // Notées comme envoyées tout de suite : un second appel ne les renvoie pas.
    for (const r of reponses) sauves.current[r.cle] = `${r.liste}|${r.libre}`;
    file.current = file.current.then(async () => {
      try {
        const retour = await enregistrerReponsesCineMatch(reponses);
        setRefus(retour.ok ? "" : retour.message || "Non enregistré. Réessaie.");
        if (!retour.ok) for (const r of reponses) delete sauves.current[r.cle];
      } catch {
        setRefus("Non enregistré. Réessaie.");
        for (const r of reponses) delete sauves.current[r.cle];
      }
    });
  }, [auto, aEnvoyer]);

  // En partant : la ligne refermée ou une autre page du site (le composant
  // disparaît), l'onglet fermé ou rechargé (pagehide). Ce qui n'est pas
  // encore enregistré part, puis le verrou se pose. Les fonctions passent
  // par des références : l'effet ne doit se défaire qu'au vrai départ, pas
  // à chaque rafraîchissement de la page.
  const surFermeture = useRef(apresFermeture);
  const envoiFinal = useRef(aEnvoyer);
  useEffect(() => {
    surFermeture.current = apresFermeture;
    envoiFinal.current = aEnvoyer;
  });
  useEffect(() => {
    if (!auto) return;
    const noeud = boite.current;
    let parti = false;
    const quitterLaPage = () => {
      if (parti) return;
      parti = true;
      try {
        const corps = JSON.stringify({ reponses: envoiFinal.current(noeud) });
        navigator.sendBeacon("/api/cinematch/verrouiller", new Blob([corps], { type: "application/json" }));
      } catch {
        // Navigateur sans sendBeacon : le verrou se posera à la prochaine fermeture.
      }
    };
    window.addEventListener("pagehide", quitterLaPage);
    return () => {
      window.removeEventListener("pagehide", quitterLaPage);
      if (parti) return;
      parti = true;
      const reponses = envoiFinal.current(noeud);
      file.current
        .then(() => quitterCineMatch(reponses))
        .catch(() => undefined)
        .then(() => surFermeture.current?.());
    };
    // `auto` ne change pas pendant la vie du tambour.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------- Le tambour
  const cranCourant = useRef(cran);
  useEffect(() => {
    cranCourant.current = cran;
  }, [cran]);
  const allerA = useCallback(
    (n: number) => {
      const suivant = Math.min(questions.length - 1, Math.max(0, n));
      if (suivant === cranCourant.current) return;
      enregistrer();
      cranCourant.current = suivant;
      setCran(suivant);
    },
    [questions.length, enregistrer],
  );

  // Les champs remis par le brouillon d'un visiteur : on relit ce qui est
  // rempli, et le tambour s'arrête sur la première question vide.
  useEffect(() => {
    const noeud = boite.current;
    if (!noeud) return;
    const etats = questions.map((q) => {
      const v = lire(noeud, q.key);
      return !!(v.liste || v.libre);
    });
    setRepondues(etats);
    const vide = etats.findIndex((r, i) => !r && !questions[i].verrouillee);
    if (vide >= 0) setCran(vide);
    // Une seule fois, à l'arrivée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Choisir dans la liste fait tourner le tambour (comme les mots-clés,
  // 05/12 : « c'est plus rapide ») ; écrire dans le champ libre s'enregistre
  // après un court silence.
  //
  // 09/12/2026 : ces changements sont écoutés par React (onChange sur la
  // boîte), plus par un écouteur posé à la main. L'écouteur à la main
  // passait AVANT le champ libre : il redessinait le tambour pendant la
  // frappe, React remettait le champ à son ancienne valeur et la lettre
  // tapée disparaissait (Serge Lequeau : « quand il écrit, cela disparaît »).
  const surChangement = useCallback(
    (cible: EventTarget) => {
      relire();
      if (cible instanceof HTMLSelectElement) {
        enregistrer();
        if (cible.value) window.setTimeout(() => allerA(cranCourant.current + 1), 350);
      } else if (auto && cible instanceof HTMLInputElement) {
        if (attente.current) window.clearTimeout(attente.current);
        attente.current = window.setTimeout(enregistrer, 900);
      }
    },
    [auto, relire, enregistrer, allerA],
  );

  // Le pouce (ou la souris) : glisser vers le haut = question suivante.
  const depart = useRef<number | null>(null);
  const appui = (e: React.PointerEvent<HTMLDivElement>) => {
    depart.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const lacher = (e: React.PointerEvent<HTMLDivElement>) => {
    if (depart.current === null) return;
    const dy = e.clientY - depart.current;
    depart.current = null;
    if (dy < -SEUIL_GLISSE) allerA(cran + 1);
    else if (dy > SEUIL_GLISSE) allerA(cran - 1);
  };

  const verrou = questions.some((q) => q.verrouillee);

  return (
    <div ref={boite} className={t.tambour} onChange={(e) => surChangement(e.target)}>
      {verrou && <p className={t.note}>{TEXTES.reponsesVerrouillees}</p>}

      <div className={t.crans}>
        {questions.map((q, i) => (
          <button
            key={q.key}
            type="button"
            className={i === cran ? t.cranCourant : repondues[i] ? t.cranFait : t.cran}
            aria-label={`Question ${i + 1}`}
            aria-current={i === cran ? "step" : undefined}
            onClick={() => allerA(i)}
          />
        ))}
      </div>

      <div
        className={t.fenetre}
        tabIndex={0}
        role="group"
        aria-label={questions[cran]?.label}
        onPointerDown={appui}
        onPointerUp={lacher}
        onPointerCancel={() => (depart.current = null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            allerA(cran + 1);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            allerA(cran - 1);
          }
        }}
      >
        <span className={t.trait} style={{ top: HAUTEUR }} aria-hidden="true" />
        <span className={t.trait} style={{ top: HAUTEUR * 2 }} aria-hidden="true" />
        {questions.map((q, i) => {
          const ecart = i - cran;
          return (
            <p
              key={q.key}
              className={ecart === 0 ? t.questionCourante : t.question}
              style={{
                transform: `translateY(${ecart * HAUTEUR}px)`,
                opacity: ecart === 0 ? 1 : Math.abs(ecart) === 1 ? 0.4 : 0,
              }}
              aria-hidden={ecart !== 0}
            >
              {q.label}
            </p>
          );
        })}
      </div>

      {questions.map((q, i) => (
        <div
          key={q.key}
          hidden={i !== cran}
          className={`${t.reponse} ${q.matchee ? `${profilStyles.question} ${profilStyles.matchee}` : ""}`}
        >
          {!q.libre && (
            <select name={`q_${q.key}`} defaultValue={q.liste} disabled={q.verrouillee} aria-label={q.label}>
              <option value="">Choisir…</option>
              {q.options.map((o) => (
                <option key={o.slug} value={o.slug}>
                  {o.label}
                </option>
              ))}
            </select>
          )}
          <ChampLibre
            name={`q_${q.key}_autre`}
            defaultValue={q.texteLibre}
            placeholder={q.libre ? "Réel ou imaginaire, qui inviterais-tu ?" : "ou autre chose…"}
            suggestions={q.suggestions}
            disabled={q.verrouillee}
            surEntree={() => allerA(i + 1)}
          />
        </div>
      ))}

      {refus && (
        <p className={t.refus} role="alert">
          {refus}
        </p>
      )}

      <div className={t.fleches}>
        <button
          type="button"
          className={t.fleche}
          aria-label="Question précédente"
          disabled={cran === 0}
          onClick={() => allerA(cran - 1)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
        <button
          type="button"
          className={t.fleche}
          aria-label="Question suivante"
          disabled={cran === questions.length - 1}
          onClick={() => allerA(cran + 1)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12l7 7 7-7" />
          </svg>
        </button>
      </div>
    </div>
  );
}
