"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLangueDuGlobe } from "@/lib/langue-globe";
import styles from "@/app/projet/mots-cles-auteur.module.css";
import { enregistrerDecors } from "./actions";

/** Auprès de qui l'auteur cherche des décors : les trois volets de Sarah (01/01/2027). */
const RECHERCHE = [
  { valeur: "partenaires", libelle: "Partenaires privés" },
  { valeur: "regions", libelle: "Régions" },
  { valeur: "cinefans", libelle: "CinéFans" },
];

type Mot = { mot: string; motEn?: string | null };
type Suggestion = { label: string; label_en: string | null };

const cleDe = (mot: string) =>
  mot
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/**
 * La rubrique « Décors & lieux » de la fiche (01/01/2027, Sarah : « sortir décors et
 * lieu pour lui donner une ligne à lui »). L'auteur y écrit les pays, villes et décors
 * de son histoire, puis coche auprès de qui il en cherche. Ces mots ne sont plus des
 * mots-clés : ils ne comptent pas pour le match (« deux films qui se tournent dans un
 * hôpital peuvent ne rien avoir en commun »), mais restent trouvés par la recherche
 * des Galaxies. Comme pour les mots-clés, la barre ne propose que des mots existants.
 * Tout s'enregistre à chaque changement, sans bouton.
 */
export default function DecorsLieux({
  projectId,
  initiaux,
  recherche: rechercheInitiale,
}: {
  projectId: string;
  initiaux: Mot[];
  recherche: string[];
}) {
  const [mots, setMots] = useState<Mot[]>(initiaux);
  const [recherche, setRecherche] = useState<string[]>(rechercheInitiale);
  const [saisie, setSaisie] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [inconnu, setInconnu] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  const en = useLangueDuGlobe() === "en";

  const enregistrer = async (suivants: Mot[], cases: string[]) => {
    const retour = await enregistrerDecors(projectId, suivants.map((m) => m.mot), cases);
    setErreur(retour.ok ? null : (retour.message ?? "L\u2019enregistrement a échoué."));
  };

  // Les suggestions pendant la frappe, à partir de deux lettres.
  useEffect(() => {
    if (minuteur.current) clearTimeout(minuteur.current);
    const q = saisie.trim();
    setInconnu(false);
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    let annule = false;
    minuteur.current = setTimeout(async () => {
      const { data } = await createClient().rpc("suggerer_decors", { q, p_limite: 8 });
      if (annule) return;
      setSuggestions((data ?? []) as Suggestion[]);
      setInconnu(!data || data.length === 0);
    }, 200);
    return () => {
      annule = true;
      if (minuteur.current) clearTimeout(minuteur.current);
    };
  }, [saisie]);

  const dejaChoisi = (mot: string) => mots.some((m) => cleDe(m.mot) === cleDe(mot));
  const proposees = suggestions.filter((s) => !dejaChoisi(s.label));

  const prendre = (s: Suggestion) => {
    const suivants = [...mots, { mot: s.label, motEn: s.label_en }];
    setMots(suivants);
    setSaisie("");
    setSuggestions([]);
    void enregistrer(suivants, recherche);
  };
  const retirer = (mot: string) => {
    const suivants = mots.filter((m) => m.mot !== mot);
    setMots(suivants);
    void enregistrer(suivants, recherche);
  };
  const basculer = (valeur: string) => {
    const cases = recherche.includes(valeur) ? recherche.filter((v) => v !== valeur) : [...recherche, valeur];
    setRecherche(cases);
    void enregistrer(mots, cases);
  };
  const montre = (m: Mot) => (en && m.motEn) || m.mot;

  return (
    <div>
      <div className={styles.zoneSaisie}>
        <span className={styles.champModes}>
          {mots.map((m) => (
            <button
              key={m.mot}
              type="button"
              className={styles.tag}
              onClick={() => retirer(m.mot)}
              aria-label={`Retirer ${montre(m)}`}
            >
              {montre(m)}
              <span className={styles.tagCroix} aria-hidden="true">
                ×
              </span>
            </button>
          ))}
          <span className={styles.zoneTape}>
            <input
              type="text"
              className={styles.champModesInput}
              placeholder={en ? "Type a place or a set…" : "Tape un lieu ou un décor…"}
              maxLength={60}
              aria-label="Décors & lieux"
              autoComplete="off"
              value={saisie}
              onChange={(e) => setSaisie(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (proposees[0]) prendre(proposees[0]);
                }
                if (e.key === "Escape") setSuggestions([]);
              }}
            />
          </span>
        </span>
        {inconnu && saisie.trim().length >= 2 && (
          <div className={styles.inconnu}>
            <p>Ce mot n&apos;existe pas encore sur le site. Essaie un mot proche.</p>
          </div>
        )}
        {proposees.length > 0 && (
          <ul className={styles.suggestions} role="listbox">
            {proposees.map((s) => (
              <li key={s.label}>
                <button type="button" role="option" aria-selected={false} onClick={() => prendre(s)}>
                  {(en && s.label_en) || s.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={styles.lignes}>
        <div className={`${styles.ligne} ${styles.ligneFixe}`} data-theme="formes">
          <span className={styles.ligneTete}>
            <span>Je cherche des décors auprès de</span>
          </span>
          {RECHERCHE.map((r) => (
            <button
              key={r.valeur}
              type="button"
              className={styles.forme}
              aria-pressed={recherche.includes(r.valeur)}
              onClick={() => basculer(r.valeur)}
            >
              {r.libelle}
            </button>
          ))}
        </div>
      </div>
      {erreur && <p role="alert">{erreur}</p>}
    </div>
  );
}
