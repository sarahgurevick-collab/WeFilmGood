"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Bandeau from "@/components/Bandeau";
import Surligne from "@/components/Surligne";
import VideopitchLecteur from "@/components/VideopitchLecteur";
import { prendreLaPlace } from "@/app/admin/profils/prise-de-place";
import BlocComedyPitch from "./BlocComedyPitch";
import { LignesMembre, type MembreEquipe, type PersonnageCadre } from "./CadreEquipe";
import ContactEnveloppe from "./ContactEnveloppe";
import MoodboardPhotos from "./MoodboardPhotos";
import OrbiteEquipe from "./OrbiteEquipe";
import { lignesDuTambour, type LigneTambour } from "./tambour-lignes";
import comedy from "./comedypitch.module.css";
import styles from "./tambour.module.css";

const HAUTEUR_RANG = 56;

/** Ceux qui ont une photo d'abord, puis l'ordre de l'auteur ; cinq au plus (06/12, Sarah). */
function choisir(liste: PersonnageCadre[]) {
  return [...liste.filter((p) => p.portrait), ...liste.filter((p) => !p.portrait)].slice(0, 5);
}

/** x, y : le point d'où la fiche s'ouvre en cercle (« 123px », ou « 50% »). */
type Fiche =
  | { genre: "personnage"; p: PersonnageCadre; x: string; y: string }
  | { genre: "membre"; m: MembreEquipe; x: string; y: string };

/**
 * L'orbite des personnages (06/12/2026, Sarah) : le premier principal au
 * centre, les autres principaux sur l'anneau intérieur, les secondaires sur
 * l'anneau extérieur ; cinq principaux et cinq secondaires au plus, ceux
 * qui ont une photo d'abord. Les anneaux tournent lentement, en sens
 * contraires. Toucher un personnage ouvre sa fiche en plein écran.
 */
function OrbitePersonnages({
  personnages,
  ouvrir,
}: {
  personnages: PersonnageCadre[];
  ouvrir: (p: PersonnageCadre, el: HTMLElement) => void;
}) {
  const principaux = choisir(personnages.filter((p) => p.principal));
  const secondaires = choisir(personnages.filter((p) => !p.principal));
  const centre = principaux[0] ?? secondaires[0];
  const interieur = principaux.slice(1);
  const exterieur = secondaires.filter((p) => p !== centre);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const astres = [
    ...(centre ? [{ p: centre, r: 0, taille: 88, classe: styles.centre, sens: 0, a: 0 }] : []),
    ...interieur.map((p, i) => ({ p, r: 86, taille: 58, classe: styles.principal, sens: 1, a: -Math.PI / 2 + (i * 2 * Math.PI) / interieur.length })),
    ...exterieur.map((p, i) => ({
      p,
      r: 138,
      taille: 46,
      classe: styles.secondaire,
      sens: -0.6,
      a: -Math.PI / 2 + (i * 2 * Math.PI) / exterieur.length + Math.PI / exterieur.length,
    })),
  ];

  useEffect(() => {
    const angles = astres.map((a) => a.a);
    const pose = () =>
      astres.forEach((a, i) => {
        const el = refs.current[i];
        if (el) el.style.transform = `translate(${Math.cos(angles[i]) * a.r}px, ${Math.sin(angles[i]) * a.r}px)`;
      });
    pose();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t0 = performance.now();
    let id = requestAnimationFrame(function tour(t) {
      const dt = (t - t0) / 1000;
      t0 = t;
      astres.forEach((a, i) => (angles[i] += dt * 0.12 * a.sens));
      pose();
      id = requestAnimationFrame(tour);
    });
    return () => cancelAnimationFrame(id);
    // Les astres ne changent pas tant que la page est là.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={styles.orbite}>
      <svg viewBox="0 0 330 330" aria-hidden="true">
        {interieur.length > 0 && <circle cx="165" cy="165" r="86" />}
        {exterieur.length > 0 && <circle cx="165" cy="165" r="138" />}
      </svg>
      {astres.map((a, i) => (
        <button
          key={a.p.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          className={`${styles.astre} ${a.classe}`}
          style={{ width: a.taille, height: a.taille, margin: `${-a.taille / 2}px 0 0 ${-a.taille / 2}px` }}
          aria-label={a.p.nom}
          title={a.p.nom}
          onClick={(e) => ouvrir(a.p, e.currentTarget)}
        >
          {a.p.portrait ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={a.p.portrait} alt="" style={{ objectPosition: a.p.cadrage }} />
          ) : (
            <span>{a.p.nom.trim().charAt(0).toUpperCase()}</span>
          )}
          {a.p.comedypitch?.attend && <span className={`${comedy.pastille} ${styles.pastilleAstre}`} aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

/**
 * Le tambour de la fiche projet (06/12/2026, Sarah, maquette « Devadasi en
 * orbite ») : sous la couverture, une ligne à la fois — Logline,
 * StoryPitch, Personnages, Mon équipe, Moodboard, Inspirations — entre deux
 * traits, les voisines floues ; son contenu s'affiche au-dessus. Le tambour
 * tourne au pouce, à la molette, au toucher d'une ligne ou avec les petites
 * flèches du bas. Une ligne sans contenu n'apparaît pas.
 */
export default function TambourProjet({
  logline,
  synopsis,
  mots = [],
  avis,
  videopitch,
  bandeAnnonce,
  langueProjet,
  personnages,
  personnageOuvert,
  equipe,
  porteur,
  moodboard,
  inspirations,
  admin,
  image,
  titre,
  tagline,
  couverture,
  bandeau,
}: {
  /** L'image du projet, en fond de toute la scène (adresse signée). */
  image: string | null;
  /** Le titre et la tagline, en haut quand le tambour tourne. */
  titre: ReactNode;
  tagline?: ReactNode;
  /** Le bas de la couverture (titre, repères, tagline, soleil, cœur). */
  couverture: ReactNode;
  /** Le ruban (« Sélectionné »…), sur la couverture seulement. */
  bandeau?: string | null;
  logline: string | null;
  synopsis: string | null;
  mots?: string[];
  avis: string | null;
  videopitch?: { fr: string | null; en: string | null; titre: string };
  bandeAnnonce?: string | null;
  langueProjet?: string | null;
  personnages: PersonnageCadre[];
  personnageOuvert?: string | null;
  equipe: MembreEquipe[];
  porteur: string;
  moodboard: string[];
  inspirations: { titre: string; annee: number | null; realisateur: string | null }[];
  admin?: { projetId: string } | null;
}) {
  const avecVideo = Boolean(bandeAnnonce || videopitch?.fr || videopitch?.en);
  const lignes = lignesDuTambour({
    logline: Boolean(logline || synopsis || avis),
    storypitch: avecVideo,
    personnages: personnages.length > 0,
    equipe: equipe.length > 0,
    moodboard: moodboard.length > 0,
    inspirations: inspirations.length > 0,
  });
  const arrivee = personnages.find((c) => c.id === personnageOuvert) ?? null;
  const [ici, setIci] = useState(() => Math.max(0, arrivee ? lignes.indexOf("Personnages") : 0));
  // On arrive sur la couverture ; glisser vers le haut (ou « ↓ Logline ») passe au tambour.
  const [couv, setCouv] = useState(!arrivee);
  // Chaque retour sur la couverture refait rebondir la flèche.
  const [retours, setRetours] = useState(0);
  // Arrivée depuis une carte des Galaxies ou un avis de ComedyPitch : la
  // ligne des personnages, et la fiche de celui-là déjà ouverte.
  const [fiche, setFiche] = useState<Fiche | null>(arrivee ? { genre: "personnage", p: arrivee, x: "50%", y: "50%" } : null);
  const [ficheVue, setFicheVue] = useState(Boolean(arrivee));
  const zone = useRef<HTMLElement | null>(null);
  const tambour = useRef<HTMLDivElement | null>(null);
  const retourFocus = useRef<HTMLElement | null>(null);

  const ligne: LigneTambour | undefined = lignes[ici];

  const aller = useCallback(
    (n: number) => {
      // Au-dessus de la première ligne : retour à la couverture.
      if (n < 0) {
        setCouv(true);
        setRetours((r) => r + 1);
        return;
      }
      setIci(Math.min(lignes.length - 1, n));
    },
    [lignes.length],
  );

  const ouvrirFiche = (f: Fiche, el?: HTMLElement | null) => {
    retourFocus.current = el ?? null;
    setFiche(f);
    setFicheVue(false);
    requestAnimationFrame(() => requestAnimationFrame(() => setFicheVue(true)));
  };
  const fermerFiche = useCallback(() => {
    setFicheVue(false);
    setTimeout(() => setFiche(null), 450);
    retourFocus.current?.focus();
  }, []);
  const depuis = (el: HTMLElement) => {
    const b = el.getBoundingClientRect();
    return { x: `${b.left + b.width / 2}px`, y: `${b.top + b.height / 2}px` };
  };

  useEffect(() => {
    if (arrivee) zone.current?.scrollIntoView({ block: "start" });
    // Une seule fois, à l'arrivée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!fiche) return;
    const touche = (e: KeyboardEvent) => e.key === "Escape" && fermerFiche();
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [fiche, fermerFiche]);

  // La molette sur la scène : depuis la couverture, elle passe au tambour ;
  // sur le tambour, elle le tourne d'un cran par geste (sinon un pavé
  // tactile le ferait défiler d'un coup). Après la dernière ligne, la page
  // défile normalement vers la suite.
  useEffect(() => {
    const el = zone.current;
    if (!el || lignes.length === 0) return;
    let dernier = 0;
    const molette = (e: WheelEvent) => {
      if (fiche) return;
      const bas = e.deltaY > 0;
      if (couv && !bas) return;
      if (!couv && bas && ici >= lignes.length - 1) return;
      if (el.getBoundingClientRect().top < -40) return;
      e.preventDefault();
      const maintenant = Date.now();
      if (maintenant - dernier < 380 || Math.abs(e.deltaY) < 4) return;
      dernier = maintenant;
      if (couv) setCouv(false);
      else aller(ici + (bas ? 1 : -1));
    };
    el.addEventListener("wheel", molette, { passive: false });
    return () => el.removeEventListener("wheel", molette);
  }, [couv, ici, lignes.length, aller, fiche]);

  // La flèche ↓ du clavier, sur la couverture, passe au tambour.
  useEffect(() => {
    if (!couv || lignes.length === 0) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "ArrowDown" || window.scrollY > 40) return;
      const cible = e.target as HTMLElement | null;
      if (cible && /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName)) return;
      e.preventDefault();
      setCouv(false);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [couv, lignes.length]);

  const y0 = useRef<number | null>(null);
  // Un glissé ne compte pas aussi comme un toucher de la ligne.
  const glisse = useRef(false);

  const yCouv = useRef<number | null>(null);

  const deuxLangues = Boolean(videopitch?.fr && videopitch?.en);
  const anglophone = Boolean(langueProjet && langueProjet !== "fr");
  const vpSecond = videopitch ? ((anglophone ? (videopitch.en ?? videopitch.fr) : (videopitch.fr ?? videopitch.en)) ?? null) : null;

  return (
    <section
      ref={zone}
      className={[styles.scene, couv ? styles.surCouv : "", !couv && ligne === "Personnages" ? styles.orbiteActive : ""].join(" ")}
      onPointerDown={(e) => {
        if (couv) yCouv.current = e.clientY;
      }}
      onPointerUp={(e) => {
        if (!couv || yCouv.current === null) return;
        const d = e.clientY - yCouv.current;
        yCouv.current = null;
        if (d < -24 && lignes.length > 0) setCouv(false);
      }}
    >
      <span id="suite" className={styles.ancre} />
      <span id="personnages" className={styles.ancre} />
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className={styles.fond} />
      ) : (
        <div className={`${styles.fond} ${styles.sansImage}`} />
      )}
      <div className={styles.voile} />
      {couv && <Bandeau valeur={bandeau ?? null} grand />}

      <div className={styles.couv} inert={!couv}>
        {couverture}
      </div>
      {couv && lignes.length > 0 && (
        <button key={retours} type="button" className={styles.suite} onClick={() => setCouv(false)}>
          <span className={styles.flecheSuite} aria-hidden="true">↓</span> {lignes[0]}
        </button>
      )}

      {lignes.length > 0 && (
      <div className={styles.vueTambour} inert={couv}>
      <div className={styles.haut}>
        <p className={styles.titreHaut}>{titre}</p>
        {tagline && <p className={styles.tagHaut}>{tagline}</p>}
      </div>
      <div className={styles.panneaux}>
        <div key={ligne} className={`${styles.panneau} ${ligne === "Personnages" ? styles.panneauOrbite : ""}`}>
          {ligne === "Logline" && (
            <div className={styles.carteTexte}>
              {logline && (
                <p>
                  <Surligne texte={logline} mots={mots} />
                </p>
              )}
              {synopsis && (
                <p>
                  <Surligne texte={synopsis} mots={mots} />
                </p>
              )}
              {/* L'« Avis WeFilmGood » d'un projet labellisé : la phrase d'encouragement des lecteurs. */}
              {avis && (
                <figure className={styles.avis}>
                  <blockquote>{avis}</blockquote>
                  <figcaption>Avis WeFilmGood</figcaption>
                </figure>
              )}
            </div>
          )}
          {ligne === "StoryPitch" && <StoryPitch videopitch={videopitch} bandeAnnonce={bandeAnnonce} vpSecond={vpSecond} deuxLangues={deuxLangues} />}
          {ligne === "Personnages" && (
            <OrbitePersonnages
              personnages={personnages}
              ouvrir={(p, el) => ouvrirFiche({ genre: "personnage", p, ...depuis(el) }, el)}
            />
          )}
          {ligne === "Mon équipe" && (
            <div className={styles.equipe}>
              {equipe.filter((m) => !m.enAttente).length >= 3 ? (
                <OrbiteEquipe
                  equipe={equipe}
                  porteur={porteur}
                  ouvert={null}
                  setOuvert={(cle) => {
                    const m = equipe.find((x) => x.cle === cle);
                    if (m) ouvrirFiche({ genre: "membre", m, x: "50%", y: "50%" });
                  }}
                />
              ) : (
                <ul className={styles.portraits}>
                  {equipe.map((m) => {
                    const rond = (
                      <>
                        <span className={styles.rond} aria-hidden="true">
                          {m.photo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={m.photo} alt="" />
                          ) : (
                            <span>{m.nom.trim().charAt(0).toUpperCase()}</span>
                          )}
                        </span>
                        <span className={styles.nom}>{m.nom}</span>
                        {m.role && <span className={styles.role}>{m.role}</span>}
                        {m.enAttente && <span className={styles.role}>{m.enAttente}</span>}
                      </>
                    );
                    return (
                      <li key={m.cle} className={m.enAttente ? styles.attente : undefined}>
                        {m.deplie ? (
                          <button type="button" className={styles.membre} onClick={(e) => ouvrirFiche({ genre: "membre", m, ...depuis(e.currentTarget) }, e.currentTarget)}>
                            {rond}
                          </button>
                        ) : !m.enAttente && m.profileId ? (
                          <Link href={`/membres/${m.profileId}`} className={styles.membre}>
                            {rond}
                          </Link>
                        ) : (
                          <div className={styles.membre}>{rond}</div>
                        )}
                        {/* L'enveloppe reste sous le portrait du porteur du projet (06/12, Sarah). */}
                        {m.cle === porteur && m.contact && (
                          <span className={styles.enveloppe}>
                            <ContactEnveloppe
                              href={m.contact.href}
                              adhesionRequise={m.contact.adhesionRequise}
                              gravityRequis={m.contact.gravityRequis}
                              indisponible={m.contact.indisponible}
                            />
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
          {ligne === "Moodboard" && (
            <div className={styles.moodboard}>
              <MoodboardPhotos photos={moodboard} />
            </div>
          )}
          {ligne === "Inspirations" && (
            <ul className={`${styles.carteTexte} ${styles.inspirations}`}>
              {inspirations.map((f, i) => (
                <li key={i}>
                  <b>{f.titre}</b>
                  {f.annee ? ` (${f.annee})` : ""}
                  {f.realisateur && <span className={styles.realisateur}> · {f.realisateur}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div
        ref={tambour}
        className={styles.tambour}
        role="listbox"
        aria-label="Contenu du projet"
        aria-activedescendant={`rang-${ici}`}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            aller(ici + 1);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            aller(ici - 1);
          }
        }}
        onPointerDown={(e) => {
          y0.current = e.clientY;
        }}
        onPointerUp={(e) => {
          if (y0.current === null) return;
          const d = e.clientY - y0.current;
          y0.current = null;
          glisse.current = Math.abs(d) > 24;
          if (glisse.current) aller(ici + (d < 0 ? 1 : -1));
        }}
      >
        <div className={styles.rangs} style={{ transform: `translateY(${HAUTEUR_RANG - ici * HAUTEUR_RANG}px)` } as CSSProperties}>
          {lignes.map((l, i) => (
            <div
              key={l}
              id={`rang-${i}`}
              role="option"
              aria-selected={i === ici}
              className={`${styles.rang} ${i === ici ? styles.ici : ""}`}
              onClick={() => {
                if (!glisse.current) aller(i);
                glisse.current = false;
              }}
            >
              {l}
            </div>
          ))}
        </div>
      </div>
      <div className={styles.fleches}>
        <button type="button" onClick={() => aller(ici - 1)} aria-label="Ligne précédente">
          ↑
        </button>
        <button type="button" onClick={() => aller(ici + 1)} aria-label="Ligne suivante" disabled={ici >= lignes.length - 1}>
          ↓
        </button>
      </div>

      </div>
      )}

      {fiche && (
        <div
          className={`${styles.plein} ${ficheVue ? styles.vu : ""}`}
          style={{ "--x": fiche.x, "--y": fiche.y } as CSSProperties}
          role="dialog"
          aria-modal="true"
          aria-label={fiche.genre === "personnage" ? fiche.p.nom : fiche.m.nom}
        >
          <button type="button" className={styles.croix} onClick={fermerFiche} aria-label="Fermer" autoFocus>
            ×
          </button>
          {fiche.genre === "personnage" ? (
            <>
              <div className={styles.hero}>
                {fiche.p.portrait && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={fiche.p.portrait} alt="" style={{ objectPosition: fiche.p.cadrage }} />
                )}
                <h2 className={styles.nomPlein}>{fiche.p.nom}</h2>
                {fiche.p.infos && <p className={styles.typePlein}>{fiche.p.infos}</p>}
              </div>
              <div className={styles.textePlein}>
                {fiche.p.proposee && <p className={styles.propose}>Proposée par WeFilmGood</p>}
                {fiche.p.bio && <p className={styles.bio}>{fiche.p.bio}</p>}
                {fiche.p.comedypitch && <BlocComedyPitch comedypitch={fiche.p.comedypitch} />}
                {/* Raccourci de l'administration (30/10, Sarah). */}
                {admin && (
                  <p className={styles.admin}>
                    <Link href={`/projet/${admin.projetId}/personnages#perso-${fiche.p.id}`}>Modifier ce personnage (photo, cadrage, texte)</Link>
                  </p>
                )}
              </div>
            </>
          ) : (
            <>
              <div className={styles.hero}>
                {fiche.m.photo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={fiche.m.photo} alt="" style={{ objectPosition: "50% 25%" }} />
                )}
                <h2 className={styles.nomPlein}>{fiche.m.nom}</h2>
                {fiche.m.role && <p className={styles.typePlein}>{fiche.m.role}</p>}
              </div>
              <div className={styles.textePlein}>
                <LignesMembre m={fiche.m} />
                <p className={styles.bio}>{fiche.m.bio || "Ce membre n'a pas encore rédigé sa biographie."}</p>
                {fiche.m.site && (
                  <p className={styles.bio}>
                    <a href={fiche.m.site} target="_blank" rel="noopener noreferrer">
                      Son site
                    </a>
                  </p>
                )}
                {admin && fiche.m.profileId && (
                  <form action={prendreLaPlace} className={styles.admin}>
                    <input type="hidden" name="profile_id" value={fiche.m.profileId} />
                    <input type="hidden" name="retour" value={`/projet/${admin.projetId}`} />
                    <button type="submit">Se mettre à sa place</button>
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

/** La ligne « StoryPitch » : la vidéo part toute seule, son coupé ; FR | ENG, ou bande-annonce | StoryPitch pour un film tourné. */
function StoryPitch({
  videopitch,
  bandeAnnonce,
  vpSecond,
  deuxLangues,
}: {
  videopitch?: { fr: string | null; en: string | null; titre: string };
  bandeAnnonce?: string | null;
  vpSecond: string | null;
  deuxLangues: boolean;
}) {
  const [langue, setLangue] = useState<"fr" | "en">(videopitch?.fr ? "fr" : "en");
  const [voirBA, setVoirBA] = useState(true);
  const ba = Boolean(bandeAnnonce) && (voirBA || !vpSecond);
  return (
    <div className={styles.video}>
      {bandeAnnonce ? (
        <VideopitchLecteur fr={vpSecond} en={null} titre={videopitch?.titre ?? ""} lien={ba ? bandeAnnonce : null} auto={!ba} />
      ) : (
        videopitch && <VideopitchLecteur fr={videopitch.fr} en={videopitch.en} titre={videopitch.titre} langue={deuxLangues ? langue : undefined} auto />
      )}
      {bandeAnnonce && vpSecond && (
        <div className={styles.choixVideo} role="group" aria-label="Vidéo">
          <button type="button" aria-pressed={ba} onClick={() => setVoirBA(true)}>
            Bande-annonce
          </button>
          <button type="button" aria-pressed={!ba} onClick={() => setVoirBA(false)}>
            StoryPitch
          </button>
        </div>
      )}
      {!bandeAnnonce && deuxLangues && (
        <div className={styles.choixVideo} role="group" aria-label="Langue du StoryPitch">
          <button type="button" aria-pressed={langue === "fr"} onClick={() => setLangue("fr")}>
            FR
          </button>
          <button type="button" aria-pressed={langue === "en"} onClick={() => setLangue("en")}>
            ENG
          </button>
        </div>
      )}
    </div>
  );
}
