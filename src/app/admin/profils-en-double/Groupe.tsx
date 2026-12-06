"use client";

import { useState, useTransition } from "react";
import formStyles from "@/components/form.module.css";
import { ecarterDoublon, reunirProfils } from "./actions";

export type ProfilDouble = {
  id: string;
  initiale: string;
  photo: string | null;
  categorie: string | null;
  projets: number;
  email: string | null;
  origine: string;
  connexion: string | null;
  adherent: boolean;
  bio: boolean;
};

const ROUGE = "#DA2C25";

/**
 * Un nom en double : les profils côte à côte, celui à garder entouré de
 * rouge (le premier par défaut, choisi par la page), et les deux boutons.
 */
export default function Groupe({ cle, nom, profils }: { cle: string; nom: string; profils: ProfilDouble[] }) {
  const [garde, setGarde] = useState(profils[0].id);
  const [fait, setFait] = useState<"reunis" | "ecarte" | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const reunir = () =>
    demarrer(async () => {
      const r = await reunirProfils(garde, profils.filter((p) => p.id !== garde).map((p) => p.id));
      if ("ok" in r) setFait("reunis");
      else setErreur(r.erreur);
    });
  const ecarter = () =>
    demarrer(async () => {
      const r = await ecarterDoublon(cle, profils.map((p) => p.id));
      if ("ok" in r) setFait("ecarte");
      else setErreur(r.erreur);
    });

  if (fait) {
    return (
      <p className={formStyles.hint} style={{ margin: "0 0 12px" }}>
        {nom} : {fait === "reunis" ? "réunis" : "pas la même personne"}
      </p>
    );
  }

  return (
    <section style={{ border: "1px solid #e3e3e3", borderRadius: 12, padding: "14px 16px", marginBottom: 14, background: "#fff" }}>
      <strong style={{ fontSize: 16 }}>{nom}</strong>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10, marginTop: 10 }}>
        {profils.map((p) => {
          const choisi = p.id === garde;
          return (
            <div
              key={p.id}
              role="button"
              tabIndex={0}
              onClick={() => setGarde(p.id)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setGarde(p.id)}
              style={{
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
                padding: "10px 12px",
                borderRadius: 8,
                cursor: "pointer",
                border: choisi ? `2px solid ${ROUGE}` : "1px solid #e3e3e3",
              }}
            >
              {p.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.photo} alt="" loading="lazy" width={44} height={44} style={{ borderRadius: "50%", objectFit: "cover", flex: "none" }} />
              ) : (
                <span
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    flex: "none",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: ROUGE,
                    color: "#fff",
                    fontWeight: 600,
                  }}
                >
                  {p.initiale}
                </span>
              )}
              <span style={{ fontSize: 13, lineHeight: 1.5, minWidth: 0 }}>
                <strong style={{ fontSize: 14 }}>
                  {[p.categorie, `${p.projets} projet${p.projets > 1 ? "s" : ""}`].filter(Boolean).join(" · ")}
                </strong>
                <br />
                <span style={{ wordBreak: "break-all" }}>{p.email ?? "sans adresse"}</span>
                <br />
                {p.origine} · {p.connexion ? `connexion le ${p.connexion}` : "jamais connecté"}
                <br />
                {[p.photo ? "avec photo" : "sans photo", p.bio ? "avec bio" : null, p.adherent ? "adhérent" : null]
                  .filter(Boolean)
                  .join(" · ")}
                <br />
                <a href={`/membres/${p.id}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} style={{ textDecoration: "underline" }}>
                  Voir le profil
                </a>
                {choisi && <span style={{ color: ROUGE, marginLeft: 8 }}>profil gardé</span>}
              </span>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 12, justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap" }}>
        {erreur && <span className={formStyles.error}>{erreur}</span>}
        <button
          type="button"
          disabled={enCours}
          onClick={ecarter}
          style={{ borderRadius: 999, padding: "7px 18px", fontSize: 14, background: "none", border: "1px solid #999", cursor: "pointer" }}
        >
          Pas la même personne
        </button>
        <button
          type="button"
          disabled={enCours}
          onClick={reunir}
          style={{ borderRadius: 999, padding: "7px 18px", fontSize: 14, background: ROUGE, color: "#fff", border: "none", cursor: "pointer" }}
        >
          {enCours ? "…" : "Réunir"}
        </button>
      </div>
    </section>
  );
}
