import { PERSONNAGE_LISIBLE } from "@/lib/personnage-lisible";
import { prenomAvantNom } from "@/lib/nom-realisateur";
import type { AvisVitrine, VitrineCinecrush as Vitrine } from "@/lib/cinecrush-visiteur";
import Chrono from "./Chrono";
import page from "./cinecrush.module.css";
import styles from "./semaine.module.css";

/**
 * La page CinéCrush du visiteur sans compte (29/12/2026, dessin validé par
 * Sarah : « Oui, c'est ça ») : la page de la semaine telle que la voit un
 * membre, mais l'écran du StoryPitch et les visages des personnages sont
 * floutés, les étoiles et le film offert sont fermés, les avis se lisent sans
 * pouvoir en écrire. Tout ce qui se clique mène à la case d'inscription.
 *
 * Image fournie par Sarah le 29/12 (« Voici une amélioration que j'aimerais ») :
 * un panneau au cadenas sur l'écran flouté (« Connecte-toi pour découvrir cette
 * histoire », « Se connecter ») et une seule barre au liseré doré qui réunit le
 * film (« Film surprise · Offert après ton vote », affiche et titre cachés),
 * les étoiles et le bouton du vote. Ces libellés viennent de son image.
 */

const dateCourte = (iso: string) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
const quand = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

function Avis({ a, reponse = false }: { a: AvisVitrine; reponse?: boolean }) {
  return (
    <li className={`${page.avis} ${a.deLAuteur ? page.avisAuteurProjet : ""}`}>
      <div className={page.corps}>
        <p className={page.qui}>
          <strong>{a.prenom ?? "Un membre"}</strong>
          {a.deLAuteur ? " · l'auteur du projet" : ""} · {quand(a.creeLe)}
        </p>
        <p className={page.texte}>{a.contenu}</p>
        {!reponse && a.reponses.length > 0 && (
          <details className={page.fil}>
            <summary>
              {a.reponses.length} réponse{a.reponses.length > 1 ? "s" : ""}
            </summary>
            <ul className={page.reponses}>
              {a.reponses.map((r) => (
                <Avis key={r.id} a={r} reponse />
              ))}
            </ul>
          </details>
        )}
      </div>
    </li>
  );
}

export default function VitrineCinecrush({
  vitrine,
  rejoindre,
  libelle,
}: {
  vitrine: Vitrine;
  /** L'ancre de la case d'inscription, plus bas sur la page. */
  rejoindre: string;
  /** Le libellé de cette case, repris sur l'écran flouté. */
  libelle: string;
}) {
  const images = "/api/cinecrush/vitrine";
  return (
    <section>
      <p className={page.semaine}>Semaine du {dateCourte(vitrine.semaine)}</p>
      <h2 className={page.titre}>{vitrine.titre}</h2>
      {vitrine.tagline && <p className={page.tagline}>{vitrine.tagline}</p>}
      <Chrono finMs={vitrine.finMs} />

      <div className={styles.semaine}>
        <div className={styles.ecran}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${images}?quoi=ecran`} alt="" className={styles.ecranFlou} />
          <span className={styles.surEcran}>
            <i>StoryPitch de l&apos;auteur · 2 min</i>
            <b>
              {vitrine.titre}
              {vitrine.prenomAuteur ? ` — ${vitrine.prenomAuteur}` : ""}
            </b>
          </span>
          {vitrine.prenomAuteur && (
            <span className={styles.auteur}>
              {vitrine.photoAuteur && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`${images}?quoi=auteur`} alt="" />
              )}
              <b>{vitrine.prenomAuteur}</b>
            </span>
          )}
          <div className={styles.panneau}>
            <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="#f2c230" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
              <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
              <path d="M12 14.5v2.2" />
            </svg>
            <p>Connecte-toi pour découvrir cette histoire</p>
            <a href={rejoindre} className={styles.rejoindre}>
              {libelle}
            </a>
          </div>
        </div>

        {/* La même barre en deux moitiés que pour les membres (maquette du 30/12). */}
        <div className={`${styles.barreVitrine} ${styles.barreDeux} ${vitrine.film ? "" : styles.barreSansFilm}`}>
          <div className={styles.coteVote}>
            <div className={styles.barreNote}>
              <span className={styles.noteQuestion}>Ton avis sur ce projet :</span>
              <a href={rejoindre} className={styles.etoilesVitrine} aria-label={libelle}>
                ★★★★★
              </a>
            </div>
            <div className={styles.barreVote}>
              <a href={rejoindre} className={styles.validerVitrine}>
                {vitrine.film ? "Valider mon vote & voir le film surprise" : "Valider mon vote"}
              </a>
              <p className={styles.noteSous}>Révélation des votes en fin de mois · Par équité</p>
            </div>
          </div>
          {vitrine.film && (
            <a href={rejoindre} className={styles.coteFilm}>
              <span className={`${styles.surpriseAffiche} ${styles.coteAffiche}`} aria-hidden="true">
                ?
              </span>
              <span className={styles.coteTexte}>
                <b>Film surprise</b>
                <span>Offert après ton vote</span>
                <span className={styles.cadenas}>
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
                    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
                  </svg>
                  Débloqué après ton vote
                </span>
                <small>Long métrage complet · Cadeau aux votants</small>
              </span>
            </a>
          )}
        </div>
      </div>

      {vitrine.personnages.length > 0 && (
        <section className={styles.bloc}>
          <h3 className={styles.blocTitre}>Personnages</h3>
          <ul className={styles.cartes}>
            {vitrine.personnages.map((p) => (
              <li key={p.id}>
                <div className={styles.carte}>
                  {p.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`${images}?quoi=perso&id=${p.id}`} alt="" loading="lazy" className={styles.carteImage} />
                  ) : (
                    <span className={styles.carteImage} aria-hidden="true" />
                  )}
                  <span className={styles.carteTexte}>
                    <b>{p.nom}</b>
                    <span>
                      {[PERSONNAGE_LISIBLE[p.type ?? ""], PERSONNAGE_LISIBLE[p.genre ?? ""], PERSONNAGE_LISIBLE[p.age ?? ""]]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {vitrine.films.length > 0 && (
        <section className={styles.bloc}>
          <h3 className={styles.blocTitre}>
            {vitrine.films.length} {vitrine.films.length > 1 ? "films" : "film"} d&apos;inspiration
          </h3>
          <ul className={styles.cartes}>
            {vitrine.films.map((f) => (
              <li key={f.titre}>
                <div className={styles.carte}>
                  {f.n != null ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`${images}?quoi=inspiration&n=${f.n}`} alt="" loading="lazy" className={styles.carteImage} />
                  ) : (
                    <span className={styles.carteImage} aria-hidden="true" />
                  )}
                  <span className={styles.carteTexte}>
                    <b>{f.titre}</b>
                    <span>{[prenomAvantNom(f.realisateur), f.annee].filter(Boolean).join(" · ")}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {vitrine.avis.length > 0 && (
        <section className={page.commentaires}>
          <h2>Les avis ({vitrine.totalAvis})</h2>
          <ul className={page.liste}>
            {vitrine.avis.map((a) => (
              <Avis key={a.id} a={a} />
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
