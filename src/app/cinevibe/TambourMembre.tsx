"use client";

import { useCallback, useLayoutEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MIN_REPONSES } from "@/lib/cinematch-constantes";
import TambourCineMatch, { type QuestionTambour } from "./TambourCineMatch";

/** Le temps de lire « Clap de fin ! » avant de remonter vers le match. */
const PAUSE_FIN = 3000;

/**
 * Le tambour de la page CinéVibe pour un membre connecté (13/12/2026,
 * Sarah : « oui, fais pareil que dans Mon profil ») : chaque réponse
 * s'enregistre seule, plus de bouton « Enregistrer ».
 *
 * Le haut de la page (ce qu'il reste à répondre, puis le match) se met à
 * jour jusqu'à la 12e réponse, puis à la dernière seulement : le match ne
 * doit pas bouger à chaque réponse. Une fois tout répondu, on remonte le
 * montrer, comme le faisait le bouton.
 */
export default function TambourMembre({ questions }: { questions: QuestionTambour[] }) {
  const router = useRouter();
  const boite = useRef<HTMLDivElement>(null);
  const avant = useRef<number | null>(null);
  const haut = useRef<number | null>(null);
  const [enCours, demarrer] = useTransition();
  const total = questions.length;

  const suivre = useCallback(
    (nombre: number) => {
      const precedent = avant.current;
      avant.current = nombre;
      if (precedent === null || precedent === nombre) return;
      const fini = nombre === total;
      if (Math.min(precedent, nombre) >= MIN_REPONSES && !fini) return;
      haut.current = boite.current?.getBoundingClientRect().top ?? null;
      demarrer(() => router.refresh());
      if (fini) window.setTimeout(() => boite.current && window.scrollTo({ top: 0, behavior: "smooth" }), PAUSE_FIN);
    },
    [router, total],
  );

  // Le match qui apparaît au-dessus ne doit pas faire sauter la question
  // qu'on est en train de lire (Safari ne compense pas tout seul).
  useLayoutEffect(() => {
    if (enCours || haut.current === null || !boite.current) return;
    const ecart = boite.current.getBoundingClientRect().top - haut.current;
    haut.current = null;
    if (Math.abs(ecart) > 1) window.scrollBy({ top: ecart, behavior: "instant" });
  }, [enCours]);

  return (
    <div ref={boite}>
      <TambourCineMatch questions={questions} auto surEnregistrees={suivre} />
    </div>
  );
}
