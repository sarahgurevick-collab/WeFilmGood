"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import profilStyles from "@/app/profil/profil.module.css";
import deposer from "@/app/projet/deposer.module.css";
import { AUDIENCES, BUDGETS, FORMATS } from "@/app/projet/ChampsFiche";
import { POSTURES, TECHNIQUES } from "@/app/projet/formes";
import LibelleSelection from "@/app/projet/LibelleSelection";
import { enregistrerChamp, enregistrerGenre, enregistrerImage, recadrerImage, type Champ, type Retour } from "./actions";
import s from "./fiche.module.css";

/**
 * La fiche projet remplie sur place (04/12/2026, Sarah : « un changement
 * plus radical »). En haut, le chapeau : ce que le talent voit dans la
 * Galaxie — image, titre, format, genre, tagline — où l'auteur écrit
 * directement (« on comprend très bien qu'il faut écrire dans le
 * chapeau »). En dessous, les lignes du reste de la fiche, qui se
 * déroulent une à une. Chaque champ s'enregistre quand on en sort.
 *
 * Les mots-clés, le Moodboard, le scénario et les personnages se
 * remplissent eux aussi dans leur ligne, avec les outils de leurs anciennes
 * pages.
 */
type SousGenre = { slug: string; label_fr: string; familles: string[] | null };

export type ProjetEnLigne = {
  id: string;
  title: string;
  tagline: string | null;
  logline: string | null;
  synopsis: string | null;
  format: string | null;
  genre_slug: string | null;
  postures: string[] | null;
  techniques: string[] | null;
  budget_range: string | null;
  target_audience: string | null;
  has_awards: boolean;
  awards_detail: string | null;
};

const SANS_BUDGET_NI_AUDIENCE = ["court_metrage", "immersif_360_vr"];

export default function FicheEnLigne({
  projet,
  sousGenresChoisis,
  genres,
  sousGenres,
  selections,
  image,
  imageComplete,
  bandeau,
  infos,
  taux,
  etat,
  motsCles,
  moodboard,
  scenario,
  personnages,
  films,
  storyPitch,
  ligneOuverte = null,
}: {
  projet: ProjetEnLigne;
  sousGenresChoisis: string[];
  genres: { slug: string; label_fr: string }[];
  sousGenres: SousGenre[];
  /** Les sélections de la Maison des Scénaristes, posées par l'administration seule. */
  selections: string[];
  image: string | null;
  /** L'image complète (avant recadrage), que l'on fait glisser dans le cadre ; null s'il n'y en a pas. */
  imageComplete: string | null;
  bandeau: ReactNode;
  /** Les lignes d'état sous le chapeau (statut, lecture d'archive…), rendues par la page. */
  infos: ReactNode;
  taux: number;
  etat: { motsCles: number; scenario: boolean; moodboard: number; personnages: number; films: number; storyPitch: boolean };
  /** L'outil des mots-clés et le Moodboard, préparés par la page, dans leur ligne. */
  motsCles: ReactNode;
  moodboard: ReactNode;
  scenario: ReactNode;
  personnages: ReactNode;
  films: ReactNode;
  storyPitch: ReactNode;
  /** La ligne ouverte à l'arrivée (retour d'un enregistrement du scénario). */
  ligneOuverte?: string | null;
}) {
  const router = useRouter();
  const id = projet.id;

  // Ce qui est enregistré (pour ne rien renvoyer quand rien n'a changé) et
  // ce qui est affiché.
  const initiaux = {
    title: projet.title ?? "",
    tagline: projet.tagline ?? "",
    logline: projet.logline ?? "",
    synopsis: projet.synopsis ?? "",
    awards_detail: projet.awards_detail ?? "",
  };
  const garde = useRef<Record<string, string>>(initiaux);
  const [textes, setTextes] = useState<Record<string, string>>(initiaux);
  const [format, setFormat] = useState(projet.format ?? "");
  const [budget, setBudget] = useState(projet.budget_range ?? "");
  const [audience, setAudience] = useState(projet.target_audience ?? "");
  const [prix, setPrix] = useState(projet.has_awards || selections.length > 0);
  // Le signe à côté d'un champ : « ok » un instant, ou le message d'un refus.
  const [signes, setSignes] = useState<Record<string, string>>({});
  const [ouverte, setOuverte] = useState<string | null>(ligneOuverte);

  const signe = (cle: string, retour: Retour) => {
    setSignes((avant) => ({ ...avant, [cle]: retour.ok ? "ok" : retour.message || "Non enregistré. Réessayez." }));
    if (retour.ok) {
      window.setTimeout(() => setSignes((avant) => (avant[cle] === "ok" ? { ...avant, [cle]: "" } : avant)), 2200);
      router.refresh();
    }
  };

  const poser = async (champ: Champ, valeur: string) => signe(champ, await enregistrerChamp(id, champ, valeur));

  /** Un champ de texte : enregistré à la sortie, s'il a changé. */
  const sortir = async (champ: "title" | "tagline" | "logline" | "synopsis" | "awards_detail") => {
    const valeur = (textes[champ] ?? "").trim();
    if (valeur === (garde.current[champ] ?? "").trim()) return;
    const retour = await enregistrerChamp(id, champ, valeur);
    if (retour.ok) garde.current[champ] = valeur;
    // Refusé (titre ou tagline vidés) : l'ancienne valeur revient.
    else setTextes((avant) => ({ ...avant, [champ]: garde.current[champ] ?? "" }));
    signe(champ, retour);
  };
  const ecrire = (champ: string) => (e: { target: { value: string } }) =>
    setTextes((avant) => ({ ...avant, [champ]: e.target.value }));

  const marque = (cle: string) =>
    signes[cle] === "ok" ? (
      <span className={s.ok} role="status" aria-label="Enregistré">
        ✓
      </span>
    ) : signes[cle] ? (
      <span className={s.refus} role="alert">
        {signes[cle]}
      </span>
    ) : null;

  // ---- L'image : un clic sur son emplacement ouvre le choix du fichier.
  const [envoi, setEnvoi] = useState(false);
  const choisirImage = async (fichier: File | undefined) => {
    if (!fichier) return;
    setEnvoi(true);
    const donnees = new FormData();
    donnees.set("project_id", id);
    donnees.set("vignette", fichier);
    let retour: Retour;
    try {
      retour = await enregistrerImage(donnees);
    } catch {
      retour = { ok: false };
    }
    setEnvoi(false);
    signe("image", retour);
  };

  // ---- Le cadrage (04/12, Sarah : « Dans le chapeau ») : quand l'image
  // complète dépasse du cadre 16/9, on la fait glisser pour choisir ce qui
  // s'affiche ; au lâcher, la vignette est recadrée. Un clic sans glisser
  // ouvre toujours le choix du fichier. Comme dans l'ancien outil, le
  // glissement repart de l'image centrée.
  const [natif, setNatif] = useState<{ l: number; h: number } | null>(null);
  const rapport = natif ? natif.l / natif.h : 16 / 9;
  const axe = !imageComplete || !natif ? null : rapport > 16 / 9 + 0.01 ? "x" : rapport < 16 / 9 - 0.01 ? "y" : null;
  // La position ne vaut que pour la vignette affichée au moment du geste :
  // dès que la vignette recadrée arrive, on la montre.
  const [cadrage, setCadrage] = useState<{ x: number; y: number; pour: string | null } | null>(null);
  const position = cadrage && cadrage.pour === image ? cadrage : null;
  const depart = useRef<{ px: number; py: number; x: number; y: number; glisse: boolean } | null>(null);
  const aGlisse = useRef(false);
  const debutGlisse = (e: React.PointerEvent<HTMLLabelElement>) => {
    if (!axe || envoi) return;
    depart.current = { px: e.clientX, py: e.clientY, x: position?.x ?? 50, y: position?.y ?? 50, glisse: false };
  };
  const glisse = (e: React.PointerEvent<HTMLLabelElement>) => {
    const d = depart.current;
    if (!d || !natif || !axe) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    if (!d.glisse) {
      if (Math.abs(dx) + Math.abs(dy) < 5) return;
      d.glisse = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const w = e.currentTarget.clientWidth;
    const h = e.currentTarget.clientHeight;
    const echelle = Math.max(w / natif.l, h / natif.h);
    const depasseX = natif.l * echelle - w;
    const depasseY = natif.h * echelle - h;
    const borne = (v: number) => Math.min(100, Math.max(0, v));
    setCadrage({
      x: axe === "x" && depasseX > 0 ? borne(d.x - (dx / depasseX) * 100) : d.x,
      y: axe === "y" && depasseY > 0 ? borne(d.y - (dy / depasseY) * 100) : d.y,
      pour: image,
    });
  };
  const finGlisse = async () => {
    const d = depart.current;
    depart.current = null;
    if (!d?.glisse || !position) return;
    aGlisse.current = true;
    // Si aucun clic ne suit (doigt relâché hors de l'image), on n'avale pas le clic suivant.
    window.setTimeout(() => (aGlisse.current = false), 300);
    setEnvoi(true);
    let retour: Retour;
    try {
      retour = await recadrerImage(id, Math.round(position.x), Math.round(position.y));
    } catch {
      retour = { ok: false };
    }
    setEnvoi(false);
    if (!retour.ok) setCadrage(null);
    signe("image", retour);
  };

  // ---- Le genre, à plat : quatre rangées d'ovales au lieu de l'escalier.
  const [genreOuvert, setGenreOuvert] = useState(false);
  const [genre, setGenre] = useState({
    famille: projet.genre_slug ?? "",
    sous: sousGenresChoisis,
    posture: (projet.postures ?? [])[0] ?? "",
    techniques: projet.techniques ?? [],
  });
  const attente = useRef<number | null>(null);
  const choisirGenre = (suivant: typeof genre) => {
    setGenre(suivant);
    if (!suivant.famille) return;
    // Plusieurs clics de suite : un seul enregistrement, une fois le calme revenu.
    if (attente.current) window.clearTimeout(attente.current);
    attente.current = window.setTimeout(async () => {
      signe("genre", await enregistrerGenre(id, suivant.famille, suivant.sous, suivant.posture, suivant.techniques));
    }, 600);
  };
  const sousDeLaFamille = sousGenres.filter((g) => !g.familles || g.familles.includes(genre.famille));
  const resumeGenre = [
    genres.find((g) => g.slug === genre.famille)?.label_fr,
    ...genre.sous.map((slug) => sousGenres.find((g) => g.slug === slug)?.label_fr),
  ]
    .filter(Boolean)
    .join(" · ");

  const sansBudget = SANS_BUDGET_NI_AUDIENCE.includes(format);
  const libelle = (liste: { value: string; label: string }[], valeur: string) =>
    liste.find((o) => o.value === valeur)?.label ?? "";

  const basculer = (cle: string) => setOuverte((avant) => (avant === cle ? null : cle));

  return (
    <div className={s.fiche}>
      {/* ------------------------------------------------ Le chapeau */}
      <section className={s.chapeau} aria-label={`Fiche de ${projet.title}`}>
        <div className={s.chapeauTete}>
          <p className={profilStyles.afficheSurtitre}>Ce que voit un talent connecté</p>
          <p className={s.taux}>
            Fiche complétée <strong>{taux} %</strong>
          </p>
        </div>
        <div className={profilStyles.jauge} aria-hidden="true">
          <span style={{ width: `${taux}%` }} />
        </div>

        <div className={s.haut}>
          <div className={s.cadreImage}>
            <label
              className={`${s.image} ${image ? "" : s.imageVide} ${axe ? s.imageGlisse : ""}`}
              style={axe ? { touchAction: axe === "x" ? "pan-y" : "pan-x" } : undefined}
              onPointerDown={debutGlisse}
              onPointerMove={glisse}
              onPointerUp={finGlisse}
              onPointerCancel={finGlisse}
              onClickCapture={(e) => {
                // Le clic qui suit un glissement n'ouvre pas le choix du fichier.
                if (aGlisse.current) {
                  aGlisse.current = false;
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
            >
              {bandeau}
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={position && imageComplete ? imageComplete : image}
                  alt=""
                  draggable={false}
                  style={position ? { objectPosition: `${position.x}% ${position.y}%` } : undefined}
                />
              ) : (
                <span>+ votre image de présentation</span>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                disabled={envoi}
                onChange={(e) => {
                  choisirImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {envoi && <span className={s.envoi} aria-hidden="true" />}
            </label>
            {image && imageComplete && (
              // Chargée à part, sans s'afficher : sa taille dit si elle dépasse du cadre.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageComplete}
                alt=""
                hidden
                // Déjà chargée avant que la page ne s'anime : « onLoad » ne viendrait pas.
                ref={(el) => {
                  if (el?.complete && el.naturalWidth && !natif) setNatif({ l: el.naturalWidth, h: el.naturalHeight });
                }}
                onLoad={(e) => setNatif({ l: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              />
            )}
            {axe && <p className={s.aideImage}>Glissez l&apos;image pour choisir ce qui s&apos;affiche.</p>}
          </div>

          <div className={s.textes}>
            <div className={s.rang}>
              <input
                className={s.titre}
                type="text"
                aria-label="Titre du projet"
                placeholder="Titre du projet"
                value={textes.title}
                onChange={ecrire("title")}
                onBlur={() => sortir("title")}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
              />
              {marque("title")}
            </div>

            <div className={s.ovales}>
              <select
                className={`${s.ovale} ${format ? "" : s.ovaleVide}`}
                aria-label="Format"
                value={format}
                onChange={(e) => {
                  setFormat(e.target.value);
                  poser("format", e.target.value);
                }}
              >
                <option value="" disabled>
                  Choisir un format
                </option>
                {FORMATS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={`${s.ovale} ${resumeGenre ? "" : s.ovaleVide}`}
                aria-expanded={genreOuvert}
                onClick={() => setGenreOuvert((o) => !o)}
              >
                {resumeGenre || "+ genre"}
              </button>
              {marque("format")}
              {marque("genre")}
            </div>

            {genreOuvert && (
              <div className={s.genre}>
                <div className={s.rangee}>
                  <span className={s.numero}>1</span>
                  {genres.map((g) => (
                    <button
                      key={g.slug}
                      type="button"
                      className={genre.famille === g.slug ? s.choisi : s.choix}
                      aria-pressed={genre.famille === g.slug}
                      onClick={() =>
                        choisirGenre({ ...genre, famille: g.slug, sous: genre.famille === g.slug ? genre.sous : [] })
                      }
                    >
                      {g.label_fr}
                    </button>
                  ))}
                </div>
                {genre.famille && (
                  <div className={s.rangee}>
                    <span className={s.numero}>2</span>
                    {sousDeLaFamille.map((g) => {
                      const pris = genre.sous.includes(g.slug);
                      const plein = genre.sous.length >= 3 && !pris;
                      return (
                        <button
                          key={g.slug}
                          type="button"
                          className={`${pris ? s.choisi : s.choix} ${plein ? s.estompe : ""}`}
                          aria-pressed={pris}
                          disabled={plein}
                          onClick={() =>
                            choisirGenre({
                              ...genre,
                              sous: pris ? genre.sous.filter((x) => x !== g.slug) : [...genre.sous, g.slug],
                            })
                          }
                        >
                          {g.label_fr}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className={s.rangee}>
                  <span className={s.numero}>3</span>
                  {POSTURES.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      className={genre.posture === p.value ? s.choisi : s.choix}
                      aria-pressed={genre.posture === p.value}
                      onClick={() => choisirGenre({ ...genre, posture: p.value })}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className={s.rangee}>
                  <span className={s.numero}>4</span>
                  {TECHNIQUES.map((t) => {
                    const pris = genre.techniques.includes(t.value);
                    return (
                      <button
                        key={t.value}
                        type="button"
                        className={pris ? s.choisi : s.choix}
                        aria-pressed={pris}
                        onClick={() =>
                          choisirGenre({
                            ...genre,
                            techniques: pris ? genre.techniques.filter((x) => x !== t.value) : [...genre.techniques, t.value],
                          })
                        }
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className={s.rang}>
              <textarea
                className={s.tagline}
                aria-label="Tagline"
                placeholder="+ votre tagline"
                rows={2}
                maxLength={300}
                value={textes.tagline}
                onChange={ecrire("tagline")}
                onBlur={() => sortir("tagline")}
              />
              {marque("tagline")}
            </div>

            {marque("image")}
            {infos}
            <Link href={`/projet/${id}`} className={profilStyles.afficheLien}>
              Voir ma fiche
            </Link>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ Les lignes */}
      <div className={s.lignes}>
        <Ligne
          titre="Logline"
          resume={textes.logline || "Un petit résumé de l'histoire, en quelques phrases"}
          fait={!!textes.logline.trim()}
          ouverte={ouverte === "logline"}
          surClic={() => basculer("logline")}
          marque={marque("logline")}
        >
          <textarea
            className={s.champ}
            aria-label="Logline"
            rows={5}
            maxLength={600}
            value={textes.logline}
            onChange={ecrire("logline")}
            onBlur={() => sortir("logline")}
          />
        </Ligne>

        <Ligne
          titre="Votre projet a-t-il eu des prix ou des sélections ?"
          resume={[...selections, textes.awards_detail].filter(Boolean).join(" · ")}
          fait={prix}
          ouverte={ouverte === "prix"}
          surClic={() => basculer("prix")}
          marque={marque("has_awards") ?? marque("awards_detail")}
        >
          <label className={deposer.question}>
            <span className={deposer.interrupteur}>
              <input
                type="checkbox"
                aria-label="Votre projet a-t-il eu des prix ou des sélections ?"
                checked={prix}
                // Une sélection de la Maison des Scénaristes : l'interrupteur reste sur OUI.
                disabled={selections.length > 0}
                onChange={(e) => {
                  setPrix(e.target.checked);
                  if (!e.target.checked) {
                    garde.current.awards_detail = "";
                    setTextes((avant) => ({ ...avant, awards_detail: "" }));
                  }
                  poser("has_awards", e.target.checked ? "oui" : "non");
                }}
              />
              <span className={deposer.rond} aria-hidden="true" />
            </span>
          </label>
          {selections.length > 0 && (
            <div className={s.selections}>
              {selections.map((sel) => (
                <span key={sel}>
                  <LibelleSelection libelle={sel} />
                </span>
              ))}
            </div>
          )}
          {prix && (
            <label className={s.sousChamp}>
              <span>{selections.length > 0 ? "Autres prix (facultatif)" : "Lesquels ?"}</span>
              <textarea
                className={s.champ}
                rows={3}
                placeholder="Festival, année, prix obtenu…"
                value={textes.awards_detail}
                onChange={ecrire("awards_detail")}
                onBlur={() => sortir("awards_detail")}
              />
            </label>
          )}
        </Ligne>

        {!sansBudget && (
          <Ligne
            titre="Budget estimé · Audience ciblée"
            resume={[libelle(BUDGETS, budget), libelle(AUDIENCES, audience)].filter(Boolean).join(" · ")}
            fait={!!budget && !!audience}
            ouverte={ouverte === "budget"}
            surClic={() => basculer("budget")}
            marque={marque("budget_range") ?? marque("target_audience")}
          >
            <div className={s.deux}>
              <label className={s.sousChamp}>
                <span>Budget estimé</span>
                <select
                  className={s.ovale}
                  value={budget}
                  onChange={(e) => {
                    setBudget(e.target.value);
                    poser("budget_range", e.target.value);
                  }}
                >
                  <option value="">Non précisé</option>
                  {BUDGETS.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={s.sousChamp}>
                <span>Audience ciblée</span>
                <select
                  className={s.ovale}
                  value={audience}
                  onChange={(e) => {
                    setAudience(e.target.value);
                    poser("target_audience", e.target.value);
                  }}
                >
                  <option value="">Non précisé</option>
                  {AUDIENCES.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </Ligne>
        )}

        <Ligne
          titre="Plus…"
          resume={textes.synopsis || "Informations supplémentaires sur le projet : lien vers un teaser…"}
          fait={!!textes.synopsis.trim()}
          ouverte={ouverte === "synopsis"}
          surClic={() => basculer("synopsis")}
          marque={marque("synopsis")}
        >
          <textarea
            className={s.champ}
            aria-label="Plus…"
            rows={4}
            maxLength={1000}
            value={textes.synopsis}
            onChange={ecrire("synopsis")}
            onBlur={() => sortir("synopsis")}
          />
        </Ligne>

        <Ligne
          titre="Mots-clés"
          resume={
            etat.motsCles > 0
              ? ""
              : "Optimisez la recherche avec des mots-clés adaptés à votre projet pour booster sa visibilité."
          }
          fait={etat.motsCles > 0}
          ouverte={ouverte === "mots"}
          surClic={() => basculer("mots")}
          large
        >
          {motsCles}
        </Ligne>
        <Ligne
          titre="Films ou séries proches de votre projet"
          resume={etat.films >= 3 ? "" : "Citez au moins 3 films ou séries qui se rapprochent de votre projet."}
          fait={etat.films >= 3}
          ouverte={ouverte === "films"}
          surClic={() => basculer("films")}
        >
          {films}
        </Ligne>
        <Ligne
          titre="Moodboard"
          resume=""
          fait={etat.moodboard > 0}
          ouverte={ouverte === "moodboard"}
          surClic={() => basculer("moodboard")}
        >
          {moodboard}
        </Ligne>
        <Ligne
          titre="Scénario"
          resume=""
          fait={etat.scenario}
          ouverte={ouverte === "scenario"}
          surClic={() => basculer("scenario")}
          large
        >
          {scenario}
        </Ligne>
        <Ligne
          titre="Le StoryPitch"
          resume={etat.storyPitch ? "" : "Deux minutes face caméra pour donner envie de lire votre scénario."}
          fait={etat.storyPitch}
          ouverte={ouverte === "storypitch"}
          surClic={() => basculer("storypitch")}
        >
          {storyPitch}
        </Ligne>
        <Ligne
          titre="Les personnages"
          resume=""
          fait={etat.personnages > 0}
          ouverte={ouverte === "personnages"}
          surClic={() => basculer("personnages")}
          large
        >
          {personnages}
        </Ligne>
      </div>
    </div>
  );
}

/** Une ligne de la fiche : fermée, son nom et ce qu'elle contient ; ouverte, son champ. Avec `href`, elle mène à une page. */
function Ligne({
  titre,
  resume,
  fait,
  ouverte = false,
  surClic,
  href,
  marque,
  large = false,
  children,
}: {
  titre: string;
  resume: string;
  fait: boolean;
  ouverte?: boolean;
  surClic?: () => void;
  href?: string;
  marque?: ReactNode;
  /** Un gros morceau (mots-clés, scénario, personnages) : toute la largeur de la ligne. */
  large?: boolean;
  children?: ReactNode;
}) {
  const tete = (
    <>
      <span className={fait ? s.pastilleFaite : s.pastille} aria-hidden="true">
        {fait ? "✓" : "+"}
      </span>
      <span className={s.ligneTexte}>
        <strong>{titre}</strong>
        {resume && !ouverte && <span>{resume}</span>}
      </span>
      {marque}
      <span className={href ? s.fleche : ouverte ? s.chevronOuvert : s.chevron} aria-hidden="true" />
    </>
  );
  if (href) {
    return (
      <Link href={href} className={`${s.ligne} ${s.ligneTete}`}>
        {tete}
      </Link>
    );
  }
  return (
    <div className={`${s.ligne} ${ouverte ? s.ligneOuverte : ""}`}>
      <button type="button" className={s.ligneTete} aria-expanded={ouverte} onClick={surClic}>
        {tete}
      </button>
      {ouverte && <div className={`${s.ligneCorps} ${large ? s.ligneCorpsLarge : ""}`}>{children}</div>}
    </div>
  );
}
