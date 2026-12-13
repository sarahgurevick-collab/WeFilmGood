"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { enregistrerReponsesCineMatch, quitterCineMatch } from "@/app/profil/actions-en-ligne";
import profilStyles from "@/app/profil/profil.module.css";
import ChampLibre from "./ChampLibre";
import { TEXTES } from "./textes";
import t from "./tambour.module.css";

/**
 * Les vingt questions de CinéVibe en tambour (06/12/2026, Sarah : « on sait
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
 *  - dans un formulaire (visiteurs de la page CinéVibe) : les vingt champs gardent leurs noms et partent avec
 *    « Enregistrer » ;
 *  - `auto` (membres connectés : « Mon profil » et page CinéVibe) : chaque réponse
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

/** « liste|libre » pour chaque question, telle qu'elle est en base. */
const empreintes = (questions: QuestionTambour[]): Record<string, string> =>
  Object.fromEntries(questions.map((q) => [q.key, `${q.liste.trim()}|${q.texteLibre.trim()}`]));

const HAUTEUR = 56;
const SEUIL_GLISSE = 24;

export default function TambourCineMatch({
  questions,
  auto = false,
  apresFermeture,
  surEnregistrees,
}: {
  questions: QuestionTambour[];
  auto?: boolean;
  /** Mode `auto` : appelé une fois les réponses enregistrées et le verrou posé. */
  apresFermeture?: () => void;
  /** Mode `auto` : le nombre de réponses bien enregistrées, à chaque changement. */
  surEnregistrees?: (nombre: number) => void;
}) {
  const boite = useRef<HTMLDivElement>(null);
  const premiere = Math.max(
    0,
    questions.findIndex((q) => !q.liste && !q.texteLibre && !q.verrouillee),
  );
  const [cran, setCran] = useState(premiere);
  // Ce qui est dans les champs, et ce que le serveur a confirmé (« liste|libre »).
  const [valeurs, setValeurs] = useState<Record<string, string>>(() => empreintes(questions));
  const [gardees, setGardees] = useState<Record<string, string>>(() => empreintes(questions));
  /**
   * Une question est faite quand sa réponse est enregistrée (mode auto) ou
   * remplie (formulaire). 13/12/2026, Sarah : sur la dernière, « il reste un
   * morceau de ligne rouge et rien ne dit que cette réponse est bien prise
   * en compte » → la question en cours passe elle aussi au vert, avec une coche.
   */
  const faites = questions.map((q) => {
    const v = valeurs[q.key] ?? "|";
    return v !== "|" && (!auto || gardees[q.key] === v);
  });
  const [refus, setRefus] = useState("");
  // Réponses déjà mémorisées : une question restée vide se remplit une seule
  // fois. Elle s'enregistre donc quand on sort du champ, pas pendant la
  // frappe (13/12 : une pause au milieu d'un nom figeait le début du mot),
  // puis elle se ferme comme les autres.
  const verrou = questions.some((q) => q.verrouillee);
  const fermee = (q: QuestionTambour) =>
    q.verrouillee || (auto && verrou && (gardees[q.key] ?? "|") !== "|");

  /** Ce que contiennent les champs d'une question, lu dans la page. */
  const lire = useCallback((noeud: HTMLElement | null, key: string): Valeurs => {
    const liste = noeud?.querySelector<HTMLSelectElement>(`select[name="q_${key}"]`)?.value ?? "";
    const libre = noeud?.querySelector<HTMLInputElement>(`input[name="q_${key}_autre"]`)?.value ?? "";
    return { liste: liste.trim(), libre: libre.trim() };
  }, []);

  const relire = useCallback(() => {
    const noeud = boite.current;
    setValeurs(
      Object.fromEntries(
        questions.map((q) => {
          const v = lire(noeud, q.key);
          return [q.key, `${v.liste}|${v.libre}`];
        }),
      ),
    );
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
        else
          setGardees((avant) => ({
            ...avant,
            ...Object.fromEntries(reponses.map((r) => [r.cle, `${r.liste}|${r.libre}`])),
          }));
      } catch {
        setRefus("Non enregistré. Réessaie.");
        for (const r of reponses) delete sauves.current[r.cle];
      }
    });
  }, [auto, aEnvoyer]);

  const nbGardees = Object.values(gardees).filter((v) => v !== "|").length;
  useEffect(() => {
    surEnregistrees?.(nbGardees);
  }, [nbGardees, surEnregistrees]);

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
    relire();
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
  const surChangement = (cible: EventTarget) => {
    relire();
    if (cible instanceof HTMLSelectElement) {
      enregistrer();
      if (cible.value) window.setTimeout(() => allerA(cranCourant.current + 1), 350);
    } else if (auto && !verrou && cible instanceof HTMLInputElement) {
      if (attente.current) window.clearTimeout(attente.current);
      attente.current = window.setTimeout(enregistrer, 900);
    }
  };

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

  return (
    <div
      ref={boite}
      className={t.tambour}
      onChange={(e) => surChangement(e.target)}
      onBlur={(e) => {
        if (verrou && e.target instanceof HTMLInputElement) enregistrer();
      }}
    >
      {verrou && <p className={t.note}>{TEXTES.reponsesVerrouillees(faites.every(Boolean))}</p>}

      <div className={t.crans}>
        {questions.map((q, i) => (
          <button
            key={q.key}
            type="button"
            className={i === cran ? (faites[i] ? t.cranCourantFait : t.cranCourant) : faites[i] ? t.cranFait : t.cran}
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
        {auto && faites[cran] && (
          <span className={t.coche} role="status" aria-label="Enregistré">
            ✓
          </span>
        )}
      </div>

      {questions.map((q, i) => (
        <div
          key={q.key}
          hidden={i !== cran}
          className={`${t.reponse} ${q.matchee ? `${profilStyles.question} ${profilStyles.matchee}` : ""}`}
        >
          {!q.libre && (
            <select name={`q_${q.key}`} defaultValue={q.liste} disabled={fermee(q)} aria-label={q.label}>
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
            disabled={fermee(q)}
            surEntree={() => {
              enregistrer();
              allerA(i + 1);
            }}
          />
        </div>
      ))}

      {refus && (
        <p className={t.refus} role="alert">
          {refus}
        </p>
      )}

      {/* Les vingt réponses sont enregistrées (13/12, texte de Sarah). */}
      {auto && faites.every(Boolean) && (
        <p className={t.fin} role="status">
          <span className={t.finCoche} aria-hidden="true">
            ✓
          </span>
          Clap de fin ! C&apos;est dans la boîte, bravo !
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
