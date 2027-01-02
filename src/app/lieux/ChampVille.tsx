"use client";

import { useEffect, useState } from "react";
import styles from "./lieux.module.css";

/**
 * La ville d'un lieu, choisie dans la liste du site (02/01/2027, Sarah) : on tape
 * les premières lettres, on choisit. C'est ce choix qui place l'épingle sur le globe.
 */
export default function ChampVille() {
  const [tape, setTape] = useState("");
  const [choisie, setChoisie] = useState("");
  const [villes, setVilles] = useState<string[]>([]);

  useEffect(() => {
    if (tape.trim().length < 2 || tape === choisie) return;
    const arret = new AbortController();
    const attente = setTimeout(() => {
      fetch(`/api/villes?q=${encodeURIComponent(tape)}`, { signal: arret.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((liste: string[]) => setVilles(liste))
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(attente);
      arret.abort();
    };
  }, [tape, choisie]);

  const ouvertes = tape.trim().length >= 2 && tape !== choisie ? villes : [];

  return (
    <div className={styles.champVille}>
      <input
        type="text"
        value={tape}
        onChange={(e) => {
          setTape(e.target.value);
          setChoisie("");
        }}
        placeholder="Tape les premières lettres, puis choisis"
        autoComplete="off"
        required
        aria-autocomplete="list"
      />
      <input type="hidden" name="ville" value={choisie} />
      {ouvertes.length > 0 && (
        <ul role="listbox">
          {ouvertes.map((v) => (
            <li key={v}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => {
                  setChoisie(v);
                  setTape(v);
                  setVilles([]);
                }}
              >
                {v}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
