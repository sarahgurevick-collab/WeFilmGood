"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import MotsClesAuteur, { type MotInitial, type Nuages } from "@/app/projet/MotsClesAuteur";
import type { Match } from "@/app/projet/match";
import { enregistrerFormes, enregistrerMotsCles } from "./actions";
import s from "./fiche.module.css";

/**
 * Les mots-clés dans leur ligne de « Mes projets » (04/12/2026) : le même
 * outil que dans le formulaire (barre, lignes des thèmes, nuage), mais sans bouton
 * « Enregistrer ». Il écrit ses mots dans des champs cachés ; on les
 * surveille, et un instant après le dernier changement ils sont enregistrés.
 */
export default function MotsClesEnLigne({
  projectId,
  initiaux,
  nuages,
  match,
  posture,
  techniques,
}: {
  /** Fiction ou documentaire et la technique de la fiche : deux lignes de plus (04/12). */
  posture: string;
  techniques: string[];
  projectId: string;
  initiaux: MotInitial[];
  nuages: Nuages;
  match: Match | null;
}) {
  const router = useRouter();
  const zone = useRef<HTMLDivElement>(null);
  const [signe, setSigne] = useState("");
  // Fiction ou documentaire et la technique : enregistrés un instant après le dernier clic.
  const [formes, setFormes] = useState({ posture, techniques });
  const attenteFormes = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(attenteFormes.current), []);
  const changerFormes = (p: string, t: string[]) => {
    setFormes({ posture: p, techniques: t });
    window.clearTimeout(attenteFormes.current);
    attenteFormes.current = window.setTimeout(async () => {
      const retour = await enregistrerFormes(projectId, p, t);
      if (retour.ok) {
        setSigne("ok");
        window.setTimeout(() => setSigne((avant) => (avant === "ok" ? "" : avant)), 2200);
        router.refresh();
      } else {
        setSigne(retour.message || "Non enregistré. Réessaie.");
      }
    }, 600);
  };

  useEffect(() => {
    const boite = zone.current;
    if (!boite) return;
    const lire = () => ({
      mots: [...boite.querySelectorAll<HTMLInputElement>('input[name="mots_cles_auteur"]')].map((i) => i.value),
      themes: [...boite.querySelectorAll<HTMLInputElement>('input[name="mots_cles_auteur_theme"]')].map((i) => i.value),
    });
    let garde = JSON.stringify(lire());
    let attente: number | undefined;
    const guetteur = new MutationObserver(() => {
      window.clearTimeout(attente);
      attente = window.setTimeout(async () => {
        const maintenant = lire();
        const empreinte = JSON.stringify(maintenant);
        if (empreinte === garde) return;
        const retour = await enregistrerMotsCles(projectId, maintenant.mots, maintenant.themes);
        if (retour.ok) {
          garde = empreinte;
          setSigne("ok");
          window.setTimeout(() => setSigne((avant) => (avant === "ok" ? "" : avant)), 2200);
          router.refresh();
        } else {
          setSigne(retour.message || "Non enregistré. Réessaie.");
        }
      }, 900);
    });
    guetteur.observe(boite, { childList: true, subtree: true, attributes: true, attributeFilter: ["value"] });
    return () => {
      guetteur.disconnect();
      window.clearTimeout(attente);
    };
  }, [projectId, router]);

  return (
    <div ref={zone}>
      <MotsClesAuteur initiaux={initiaux} nuages={nuages} match={match} formes={{ ...formes, surChange: changerFormes }} />
      {signe === "ok" ? (
        <span className={s.ok} role="status" aria-label="Enregistré">
          ✓
        </span>
      ) : signe ? (
        <span className={s.refus} role="alert">
          {signe}
        </span>
      ) : null}
    </div>
  );
}
