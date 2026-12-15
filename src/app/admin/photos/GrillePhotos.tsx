"use client";

import { useState, useTransition } from "react";
import { cocherPhoto, deplacerPhoto, legenderPhoto, supprimerPhoto } from "./actions";

export type PhotoAffichee = {
  id: string;
  vignette: string | null;
  grand: string | null;
  legende: string | null;
  /** La légende écrite par Sarah pour le site. */
  legendeSite: string | null;
  /** Le dossier de la photo et sa page Facebook (mds, wefilmgood). */
  dossier: string;
  source: string;
  date: string | null;
  enLigne: boolean;
  album?: string;
};

/**
 * Les photos d'un album, à cocher une à une (cochée = peut aller en
 * ligne). Un clic sur la photo l'ouvre en grand ; la croix referme.
 * « Supprimer » (15/12/2026, Sarah) retire la photo de la page et du site.
 * Sous chaque photo (15/12, Sarah : « ajoute de quoi déplacer une photo et
 * lui écrire sa légende ») : sa légende pour le site, enregistrée en
 * quittant le champ, et son dossier, qu'on change avec « Déplacer ».
 */
export default function GrillePhotos({
  photos,
  dossiers = {},
  quitteAuDeplacement = false,
}: {
  photos: PhotoAffichee[];
  /** Les noms des dossiers de chaque page Facebook, proposés au déplacement. */
  dossiers?: Record<string, string[]>;
  /** true dans la vue d'un dossier : une photo déplacée quitte la grille. */
  quitteAuDeplacement?: boolean;
}) {
  const [coches, setCoches] = useState(() => new Map(photos.map((p) => [p.id, p.enLigne])));
  const [ouverte, setOuverte] = useState<PhotoAffichee | null>(null);
  const [supprimees, setSupprimees] = useState<Set<string>>(() => new Set());
  const [, demarrer] = useTransition();

  const supprimer = (id: string) => {
    setSupprimees((s) => new Set(s).add(id));
    demarrer(async () => {
      const r = await supprimerPhoto(id);
      if (!r.ok)
        setSupprimees((s) => {
          const n = new Set(s);
          n.delete(id);
          return n;
        });
    });
  };

  const basculer = (id: string) => {
    const valeur = !coches.get(id);
    setCoches(new Map(coches).set(id, valeur));
    demarrer(async () => {
      const r = await cocherPhoto(id, valeur);
      if (!r.ok) setCoches((c) => new Map(c).set(id, !valeur));
    });
  };

  return (
    <>
      {/* Les dossiers proposés au déplacement, une liste par page Facebook. */}
      {Object.entries(dossiers).map(([source, noms]) => (
        <datalist key={source} id={`dossiers-${source}`}>
          {noms.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
      ))}
      <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 14, listStyle: "none", padding: 0, margin: "16px 0" }}>
        {photos.filter((p) => !supprimees.has(p.id)).map((p) => {
          const coche = coches.get(p.id) ?? false;
          return (
            <li
              key={p.id}
              style={{ border: `3px solid ${coche ? "#DA2C25" : "transparent"}`, borderRadius: 12, padding: 4, background: "var(--surface, #fff)" }}
            >
              <button type="button" onClick={() => setOuverte(p)} style={{ display: "block", width: "100%", padding: 0, border: 0, background: "none", cursor: "zoom-in" }}>
                {p.vignette && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.vignette} alt={p.legende ?? ""} loading="lazy" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 8, background: "#eee", display: "block" }} />
                )}
              </button>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 4px 4px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, cursor: "pointer" }}>
                  <input type="checkbox" checked={coche} onChange={() => basculer(p.id)} style={{ width: 18, height: 18, accentColor: "#DA2C25" }} />
                  <span>{coche ? "En ligne" : "Mettre en ligne"}</span>
                </label>
                <button
                  type="button"
                  onClick={() => supprimer(p.id)}
                  style={{ fontSize: 13, padding: "4px 12px", borderRadius: 999, border: "1px solid #ccc", background: "#fff", color: "#333", cursor: "pointer" }}
                >
                  Supprimer
                </button>
              </div>
              <ChampsPhoto
                photo={p}
                onDeplacee={() => {
                  if (quitteAuDeplacement) setSupprimees((x) => new Set(x).add(p.id));
                }}
              />
              {(p.album || p.date) && (
                <p style={{ margin: "0 4px 4px", fontSize: 12, color: "var(--dim, #666)" }}>
                  {[p.album, p.date].filter(Boolean).join(" · ")}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {ouverte && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setOuverte(null)}
          style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,.88)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 16 }}
        >
          <button
            type="button"
            aria-label="Fermer"
            onClick={() => setOuverte(null)}
            style={{ position: "absolute", top: 12, right: 16, fontSize: 34, lineHeight: 1, color: "#fff", background: "none", border: 0, cursor: "pointer" }}
          >
            ×
          </button>
          {ouverte.grand && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ouverte.grand} alt={ouverte.legende ?? ""} onClick={(e) => e.stopPropagation()} style={{ maxWidth: "100%", maxHeight: "82vh", objectFit: "contain" }} />
          )}
          {(ouverte.legende || ouverte.date) && (
            <p onClick={(e) => e.stopPropagation()} style={{ color: "#eee", maxWidth: 800, textAlign: "center", fontSize: 14, marginTop: 12, userSelect: "text", cursor: "text" }}>
              {[ouverte.date, ouverte.legende].filter(Boolean).join(" — ")}
            </p>
          )}
        </div>
      )}
    </>
  );
}

const champ = { width: "100%", fontSize: 13, padding: "5px 8px", border: "1px solid #ccc", borderRadius: 6, background: "#fff", color: "#222", boxSizing: "border-box" } as const;

/** La légende et le dossier d'une photo. */
function ChampsPhoto({ photo, onDeplacee }: { photo: PhotoAffichee; onDeplacee: () => void }) {
  const [legende, setLegende] = useState(photo.legendeSite ?? "");
  const [gardee, setGardee] = useState(photo.legendeSite ?? "");
  const [dossier, setDossier] = useState(photo.dossier);
  const [actuel, setActuel] = useState(photo.dossier);
  const [etat, setEtat] = useState<"" | "ok" | "echec">("");
  const [, demarrer] = useTransition();
  const liste = `dossiers-${photo.source}`;

  const enregistrerLegende = (texte = legende) => {
    if (texte.trim() === gardee.trim()) return;
    demarrer(async () => {
      const r = await legenderPhoto(photo.id, texte);
      setEtat(r.ok ? "ok" : "echec");
      if (r.ok) setGardee(texte);
    });
  };
  // Le texte publié sur Facebook avec la photo : un clic le recopie dans la
  // légende et l'enregistre, Sarah le corrige ensuite (15/12 : « je n'arrive
  // pas à copier coller ce texte »).
  const texteFacebook = (photo.legende ?? "").replace(/\s+/g, " ").trim().slice(0, 1000);
  const reprendre = () => {
    setLegende(texteFacebook);
    setEtat("");
    enregistrerLegende(texteFacebook);
  };
  const deplacer = () => {
    const nom = dossier.trim();
    if (!nom || nom === actuel) return;
    demarrer(async () => {
      const r = await deplacerPhoto(photo.id, nom);
      setEtat(r.ok ? "ok" : "echec");
      if (r.ok) {
        setActuel(nom);
        onDeplacee();
      }
    });
  };
  const change = dossier.trim() !== "" && dossier.trim() !== actuel;

  return (
    <div style={{ display: "grid", gap: 6, padding: "2px 4px 6px" }}>
      <label style={{ display: "grid", gap: 2, fontSize: 12, color: "var(--dim, #666)" }}>
        Légende
        <input
          value={legende}
          onChange={(e) => {
            setLegende(e.target.value);
            setEtat("");
          }}
          onBlur={() => enregistrerLegende()}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          maxLength={1000}
          style={champ}
        />
      </label>
      {texteFacebook && legende.trim() === "" && (
        <button
          type="button"
          onClick={reprendre}
          title={texteFacebook}
          style={{ justifySelf: "start", fontSize: 12, padding: "3px 10px", borderRadius: 999, border: "1px solid #ccc", background: "#fff", color: "#333", cursor: "pointer" }}
        >
          Reprendre le texte Facebook
        </button>
      )}
      <label style={{ display: "grid", gap: 2, fontSize: 12, color: "var(--dim, #666)" }}>
        Dossier
        <input
          value={dossier}
          onChange={(e) => {
            setDossier(e.target.value);
            setEtat("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") deplacer();
          }}
          list={liste}
          maxLength={200}
          style={champ}
        />
      </label>
      <div style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 26 }}>
        {change && (
          <button
            type="button"
            onClick={deplacer}
            style={{ fontSize: 13, padding: "4px 12px", borderRadius: 999, border: 0, background: "#DA2C25", color: "#fff", fontWeight: 700, cursor: "pointer" }}
          >
            Déplacer
          </button>
        )}
        {etat === "ok" && <span style={{ fontSize: 12, color: "#1a7f37" }}>Enregistré</span>}
        {etat === "echec" && <span style={{ fontSize: 12, color: "#DA2C25" }}>Non enregistré</span>}
      </div>
    </div>
  );
}
