"use client";

import { useEffect, useState } from "react";
import { euros } from "@/lib/euros";
import { createPortal, useFormStatus } from "react-dom";
import { acheterSoleils, adhererEtAcheterSoleils } from "@/app/adhesion/actions";
import { GRAVITY } from "@/lib/gravity-textes";
import CaseCguv from "@/components/CaseCguv";
import styles from "./couverture.module.css";

export type PackAffiche = { nombre: number; prixSans: number; prixAvec: number };

/** Un bouton de paiement qui se grise pendant le départ vers HelloAsso (pas de double paiement). */
function Payer({
  className,
  children,
  formAction,
}: {
  className: string;
  children: React.ReactNode;
  formAction?: (formData: FormData) => void;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending} formAction={formAction}>
      {children}
    </button>
  );
}

/**
 * Le bouton du soleil quand il n'en reste plus (06/12/2026, Sarah) : « + de
 * soleils » pour un adhérent, « Packs soleils » sans adhésion, avec la
 * pastille ☀ 0 comme le compteur de la barre. Il ouvre la fenêtre du Pack
 * Soleils, qui monte du bas. Sans adhésion, avant de payer, on montre le
 * prix avec l'adhésion (Sarah : « s'il accepte l'achat du pack, on lui
 * proposera l'adhésion plus avantageuse ») ; jamais de bouton « Adhérer »
 * seul sur la fiche.
 */
export default function FeuilleSoleils({
  adherent,
  libelle,
  packs,
}: {
  adherent: boolean;
  libelle: string;
  packs: PackAffiche[];
}) {
  const [ouverte, setOuverte] = useState(false);
  const [etape, setEtape] = useState<1 | 2>(1);
  const [choix, setChoix] = useState(1);
  // Le portail n'existe qu'une fois la page dans le navigateur.
  const [monte, setMonte] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMonte(true);
  }, []);
  const pack = packs[choix] ?? packs[0];

  useEffect(() => {
    if (!ouverte) return;
    const touche = (e: KeyboardEvent) => e.key === "Escape" && setOuverte(false);
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [ouverte]);

  return (
    <>
      <button
        type="button"
        className={styles.soleil}
        onClick={() => {
          setEtape(1);
          setOuverte(true);
        }}
      >
        {libelle}
        <span className={styles.pastille}>
          <span className={styles.astre} aria-hidden="true">☀</span>0
        </span>
      </button>

      {/* La fenêtre sort de la couverture (portail) : sinon la barre du bas du téléphone passerait dessus. */}
      {monte &&
        createPortal(
          <>
      <div className={`${styles.voileFeuille} ${ouverte ? styles.vu : ""}`} onClick={() => setOuverte(false)} aria-hidden="true" />
      <div className={`${styles.feuille} ${ouverte ? styles.vu : ""}`} role="dialog" aria-modal="true" aria-label={GRAVITY.achat.titre} aria-hidden={!ouverte}>
        <button type="button" className={styles.croix} onClick={() => setOuverte(false)} aria-label="Fermer" tabIndex={ouverte ? 0 : -1}>
          ×
        </button>
        {etape === 1 ? (
          <>
            <h3>{GRAVITY.achat.titre}</h3>
            <div className={styles.packs}>
              {packs.map((p, i) => (
                <button
                  key={p.nombre}
                  type="button"
                  className={styles.pack}
                  aria-pressed={i === choix}
                  onClick={() => setChoix(i)}
                  tabIndex={ouverte ? 0 : -1}
                >
                  <span>{p.nombre} soleils</span>
                  <b>{euros(adherent ? p.prixAvec : p.prixSans)} €</b>
                </button>
              ))}
            </div>
            {adherent ? (
              <form action={acheterSoleils}>
                <input type="hidden" name="nombre" value={pack.nombre} />
                <CaseCguv style={{ margin: "12px 0" }} />
                <Payer className={styles.grand}>{GRAVITY.achat.acheter}</Payer>
              </form>
            ) : (
              <button type="button" className={styles.grand} onClick={() => setEtape(2)} tabIndex={ouverte ? 0 : -1}>
                {GRAVITY.achat.acheter}
              </button>
            )}
          </>
        ) : (
          <>
            <h3>{GRAVITY.achat.avantDePayer}</h3>
            <div className={styles.compare}>
              <div>
                <b>{euros(pack.prixSans)} €</b>
                {GRAVITY.achat.sansAdhesion}
              </div>
              <div className={styles.mieux}>
                <b>{euros(pack.prixAvec)} €</b>
                {GRAVITY.achat.avecAdhesion}
              </div>
            </div>
            {/* Un seul formulaire : la case des CGUV vaut pour les deux boutons (11/12). */}
            <form action={adhererEtAcheterSoleils}>
              <input type="hidden" name="nombre" value={pack.nombre} />
              <CaseCguv style={{ margin: "12px 0" }} />
              <Payer className={styles.grand}>{GRAVITY.achat.adhererEtPrendre}</Payer>
              <Payer className={styles.second} formAction={acheterSoleils}>
                {GRAVITY.achat.continuerSans(pack.prixSans)}
              </Payer>
            </form>
          </>
        )}
      </div>
          </>,
          document.body,
        )}
    </>
  );
}
