"use client";

import { prenomAvantNom } from "@/lib/nom-realisateur";
import { useEffect, useRef, useState, useTransition } from "react";
import formStyles from "@/components/form.module.css";
import AffichePreferee from "@/components/AffichePreferee";
import { ajouterFilmPrefere, chercherFilmPrefere, retirerFilmPrefere, type FilmPrefere, type FilmTrouve } from "./films-preferes";

const MAXIMUM = 3;

/**
 * Les 3 films préférés du CinéFan dans « Mon profil » (09/12/2026, Sarah) :
 * il tape un titre, choisit le film dans la liste (ou garde son titre tel
 * qu'écrit si le film n'est pas dans la base), trois au plus, facultatif.
 * Le titre qui commence par ce qu'il tape sort en tête.
 */
export default function FilmsPreferes({ depart }: { depart: FilmPrefere[] }) {
  const [films, setFilms] = useState(depart);
  const [saisie, setSaisie] = useState("");
  const [propositions, setPropositions] = useState<FilmTrouve[]>([]);
  const [cherche, setCherche] = useState(false);
  const [erreur, setErreur] = useState(false);
  const [enCours, demarrer] = useTransition();
  const tour = useRef(0);
  const texte = saisie.trim();
  const plein = films.length >= MAXIMUM;

  useEffect(() => {
    const monTour = ++tour.current;
    if (texte.length < 2) {
      setPropositions([]);
      setCherche(false);
      return;
    }
    setCherche(true);
    const attente = setTimeout(async () => {
      try {
        const trouves = await chercherFilmPrefere(texte);
        if (monTour === tour.current) setPropositions(trouves);
      } finally {
        if (monTour === tour.current) setCherche(false);
      }
    }, 300);
    return () => clearTimeout(attente);
  }, [texte]);

  const appliquer = (r: { ok: boolean; films: FilmPrefere[] }) => {
    setErreur(!r.ok);
    if (r.ok) setFilms(r.films);
  };
  function ajouter(titre: string, filmId: number | null) {
    if (!titre.trim() || enCours || plein) return;
    tour.current++;
    setSaisie("");
    setPropositions([]);
    demarrer(async () => appliquer(await ajouterFilmPrefere(titre, filmId)));
  }

  const bouton = { background: "none", border: 0, padding: 0, color: "inherit", font: "inherit", textDecoration: "underline", cursor: "pointer" } as const;
  const ligne = { display: "flex", alignItems: "center", gap: 12, padding: "6px 0" } as const;
  const detail = (f: { annee: number | null; realisateur: string | null }) => [f.annee, prenomAvantNom(f.realisateur)].filter(Boolean).join(", ");

  return (
    <div>
      {films.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: "0 0 16px", display: "flex", gap: 12, flexWrap: "wrap" }}>
          {films.map((f) => (
            <li key={f.id} style={{ width: 104, position: "relative" }}>
              <AffichePreferee id={f.id} titre={f.titre} avecAffiche={f.film_id != null} />
              <button
                type="button"
                aria-label={`Retirer ${f.titre}`}
                title="Retirer"
                disabled={enCours}
                onClick={() => demarrer(async () => appliquer(await retirerFilmPrefere(f.id)))}
                style={{
                  position: "absolute",
                  top: -8,
                  right: -8,
                  width: 26,
                  height: 26,
                  borderRadius: "50%",
                  border: "1px solid #bbb",
                  background: "#fff",
                  color: "#111",
                  fontSize: 16,
                  lineHeight: 1,
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {!plein && (
        <div className={formStyles.field}>
          <input
            type="text"
            value={saisie}
            maxLength={200}
            placeholder="Tape un titre de film"
            aria-label="Tape un titre de film"
            autoComplete="off"
            onChange={(e) => setSaisie(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const exact = propositions.find((x) => x.titre.toLowerCase() === texte.toLowerCase());
                ajouter(exact ? exact.titre : texte, exact ? exact.film_id : null);
              }
            }}
          />
        </div>
      )}
      {!plein && texte.length >= 2 && (
        <ul style={{ listStyle: "none", padding: 0, margin: "8px 0 0" }}>
          {propositions.map((x) => (
            <li key={x.film_id} style={ligne}>
              <button type="button" style={bouton} disabled={enCours} onClick={() => ajouter(x.titre, x.film_id)}>
                {x.titre}
              </button>
              {detail(x) && <span style={{ opacity: 0.6 }}>{detail(x)}</span>}
            </li>
          ))}
          {!cherche && (
            <li style={ligne}>
              <button type="button" style={bouton} disabled={enCours} onClick={() => ajouter(texte, null)}>
                Ajouter « {texte} »
              </button>
            </li>
          )}
        </ul>
      )}
      {erreur && <p className={formStyles.error}>L&apos;enregistrement a échoué. Réessaie dans un instant.</p>}
    </div>
  );
}
