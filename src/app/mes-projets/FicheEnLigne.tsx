"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import deposer from "@/app/projet/deposer.module.css";
import { AUDIENCES, AVANCEMENTS, BUDGETS, FORMATS } from "@/app/projet/ChampsFiche";
import { POSTURES, TECHNIQUES } from "@/app/projet/formes";
import LibelleSelection from "@/app/projet/LibelleSelection";
import { enregistrerChamp, enregistrerGenre, enregistrerImage, recadrerImage, type Champ, type Retour } from "./actions";
import IconeDeposer from "@/components/IconeDeposer";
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
  progress_stage: string | null;
  target_audience: string | null;
  has_awards: boolean;
  awards_detail: string | null;
};

const SANS_BUDGET_NI_AUDIENCE = ["court_metrage", "immersif_360_vr"];

export default function FicheEnLigne({
  projet,
  sousGenresChoisis,
  genres,
  selections,
  image,
  imageComplete,
  bandeau,
  infos,
  etat,
  motsCles,
  moodboard,
  decors,
  scenario,
  personnages,
  films,
  storyPitch,
  equipe,
  ligneOuverte = null,
}: {
  projet: ProjetEnLigne;
  sousGenresChoisis: string[];
  genres: { slug: string; label_fr: string }[];
  /** Les sélections de la Maison des Scénaristes, posées par l'administration seule. */
  selections: string[];
  image: string | null;
  /** L'image complète (avant recadrage), que l'on fait glisser dans le cadre ; null s'il n'y en a pas. */
  imageComplete: string | null;
  bandeau: ReactNode;
  /** Les lignes d'état sous le chapeau (statut, lecture d'archive…), rendues par la page. */
  infos: ReactNode;
  etat: { motsCles: number; motsClesComplets: boolean; scenario: boolean; scenarioEnvoye: boolean; scenarioAEnvoyer: boolean; scenarioEnvoyeLe: string | null; moodboard: number; decors: number; personnages: number; films: number; storyPitch: boolean; equipe: number };
  /** L'outil des mots-clés et le Moodboard, préparés par la page, dans leur ligne. */
  motsCles: ReactNode;
  moodboard: ReactNode;
  /** La rubrique « Décors & lieux » (01/01/2027), en quatrième position. */
  decors: ReactNode;
  scenario: ReactNode;
  personnages: ReactNode;
  films: ReactNode;
  storyPitch: ReactNode;
  /** La ligne « Mon équipe » : l'équipe et la lettre d'invitation (05/12). */
  equipe: ReactNode;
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
  const [avancement, setAvancement] = useState(projet.progress_stage ?? "");
  const [audience, setAudience] = useState(projet.target_audience ?? "");
  const [prix, setPrix] = useState(projet.has_awards || selections.length > 0);
  // Le signe à côté d'un champ : « ok » un instant, ou le message d'un refus.
  const [signes, setSignes] = useState<Record<string, string>>({});
  const [ouverte, setOuverte] = useState<string | null>(ligneOuverte);

  const signe = (cle: string, retour: Retour) => {
    setSignes((avant) => ({ ...avant, [cle]: retour.ok ? "ok" : retour.message || "Non enregistré. Réessaie." }));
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

  // ---- Le genre : la famille dans le chapeau ; fiction ou documentaire et la
  // technique dans leur ligne. Un seul enregistrement pour les trois.
  const [genre, setGenre] = useState({
    famille: projet.genre_slug ?? "",
    sous: sousGenresChoisis,
  });
  const attente = useRef<number | null>(null);
  const choisirGenre = (suivant: typeof genre) => {
    setGenre(suivant);
    if (!suivant.famille) {
      signe("genre", { ok: false, message: "Le genre principal est obligatoire." });
      return;
    }
    // Plusieurs clics de suite : un seul enregistrement, une fois le calme revenu.
    if (attente.current) window.clearTimeout(attente.current);
    attente.current = window.setTimeout(async () => {
      signe("genre", await enregistrerGenre(id, suivant.famille, suivant.sous));
    }, 600);
  };
  const resumeFormes = [
    POSTURES.find((p) => p.value === (projet.postures ?? [])[0])?.label,
    ...TECHNIQUES.filter((t) => (projet.techniques ?? []).includes(t.value)).map((t) => t.label),
  ]
    .filter(Boolean)
    .join(" · ");

  const sansBudget = SANS_BUDGET_NI_AUDIENCE.includes(format);

  const basculer = (cle: string) => setOuverte((avant) => (avant === cle ? null : cle));

  return (
    <div className={s.fiche}>
      {/* ------------------------------------------------ Le chapeau */}
      <section className={s.chapeau} aria-label={`Fiche de ${projet.title}`}>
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
                <span className={s.imageVideTexte}>
                  <IconeDeposer taille={26} />
                  <span>+ ton image de présentation</span>
                </span>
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
            {axe && <p className={s.aideImage}>Glisse l&apos;image pour choisir ce qui s&apos;affiche.</p>}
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
              {/* Un œil à côté du titre ouvre la fiche, à la place du lien
                  « Voir ma fiche » du bas (05/12, Sarah : « c'est pas beau »). */}
              <Link href={`/projet/${id}`} className={s.oeil} aria-label="Voir ma fiche" title="Voir ma fiche">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M1.5 12s3.8-7 10.5-7 10.5 7 10.5 7-3.8 7-10.5 7S1.5 12 1.5 12Z" />
                  <circle cx="12" cy="12" r="3.2" />
                </svg>
              </Link>
              {marque("title")}
            </div>

            <div className={s.ovales}>
              <select
                className={`${s.ovale} ${s.ovaleFormat} ${format ? "" : s.ovaleVide}`}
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
              {/* Le genre : la famille seule, dans une liste, comme le format (04/12,
                  Sarah : « trop de mots-clés par rapport à la recherche avancée »). */}
              <select
                className={`${s.ovale} ${s.ovaleGenre} ${genre.famille ? "" : s.ovaleVide}`}
                aria-label="Genre"
                value={genre.famille}
                onChange={(e) =>
                  choisirGenre({ ...genre, famille: e.target.value, sous: genre.famille === e.target.value ? genre.sous : [] })
                }
              >
                <option value="" disabled>
                  + genre
                </option>
                {genres.map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {g.label_fr}
                  </option>
                ))}
              </select>
              {/* L'audience et le budget (04/12, Sarah : « 4 sélecteurs », les mêmes que la
                  recherche avancée des Galaxies, avec leurs couleurs) : seulement pour un
                  long métrage ou une série, comme ils se ferment dans la Galaxie. */}
              {!sansBudget && (
                <>
                  <select
                    className={`${s.ovale} ${s.ovaleAudience} ${audience ? "" : s.ovaleVide}`}
                    aria-label="Audience ciblée"
                    value={audience}
                    onChange={(e) => {
                      setAudience(e.target.value);
                      poser("target_audience", e.target.value);
                    }}
                  >
                    <option value="">Audience ciblée</option>
                    {AUDIENCES.map((a) => (
                      <option key={a.value} value={a.value}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                  <select
                    className={`${s.ovale} ${s.ovaleBudget} ${budget ? "" : s.ovaleVide}`}
                    aria-label="Budget estimé"
                    value={budget}
                    onChange={(e) => {
                      setBudget(e.target.value);
                      poser("budget_range", e.target.value);
                    }}
                  >
                    <option value="">Budget estimé</option>
                    {BUDGETS.map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </>
              )}
              {/* L'avancement du projet, comme sur WFG 1 (07/12) : pour tous les formats. */}
              <select
                className={`${s.ovale} ${avancement ? "" : s.ovaleVide}`}
                aria-label="Avancement du projet"
                value={avancement}
                onChange={(e) => {
                  setAvancement(e.target.value);
                  poser("progress_stage", e.target.value);
                }}
              >
                <option value="">Avancement du projet</option>
                {AVANCEMENTS.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
              {marque("format")}
              {marque("genre")}
              {marque("target_audience") ?? marque("budget_range") ?? marque("progress_stage")}
            </div>

            <div className={s.rang}>
              <textarea
                className={s.tagline}
                aria-label="Tagline"
                placeholder="+ ta tagline"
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
          marque={marque("logline") ?? marque("synopsis")}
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
          {/* « Plus… » n'a plus sa ligne (04/12, Sarah : « une fausse ligne ») : il complète la logline. */}
          <label className={s.sousChamp}>
            <span>Plus…</span>
            <textarea
              className={s.champ}
              rows={4}
              maxLength={1000}
              placeholder="Informations supplémentaires sur le projet : lien vers un teaser…"
              value={textes.synopsis}
              onChange={ecrire("synopsis")}
              onBlur={() => sortir("synopsis")}
            />
          </label>
        </Ligne>

        <Ligne
          titre="Mots-clés"
          resume={
            etat.motsCles > 0
              ? resumeFormes
              : "Optimise la recherche avec des mots-clés adaptés à ton projet pour booster sa visibilité."
          }
          fait={etat.motsClesComplets}
          etincelles
          ouverte={ouverte === "mots"}
          surClic={() => basculer("mots")}
          large
        >
          {motsCles}
        </Ligne>
        {/* Le Moodboard et les films ou séries proches, réunis (04/12, Sarah). */}
        <Ligne
          titre="Moodboard & références"
          resume={etat.films >= 3 ? "" : "Cite entre 3 et 6 films ou séries qui se rapprochent de ton projet."}
          fait={etat.moodboard > 0 && etat.films >= 3}
          ouverte={ouverte === "moodboard"}
          surClic={() => basculer("moodboard")}
        >
          {moodboard}
          <strong className={s.sousTitre}>Mes références</strong>
          {films}
        </Ligne>
        {/* « Décors & lieux », sortis des mots-clés, en quatrième position (01/01/2027, Sarah). */}
        <Ligne
          titre="Décors & lieux"
          resume=""
          fait={etat.decors > 0}
          ouverte={ouverte === "decors"}
          surClic={() => basculer("decors")}
          large
        >
          {decors}
        </Ligne>
        {/* Les personnages avant le scénario (11/12, Sarah : remplis avant de déposer). */}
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
        <Ligne
          titre="Scénario"
          resume={[
            // L'envoi à la lecture, dit sur la ligne fermée (11/12, textes validés par Sarah).
            etat.scenarioAEnvoyer
              ? "À envoyer à la lecture"
              : etat.scenarioEnvoyeLe
                ? `Envoyé à la lecture le ${etat.scenarioEnvoyeLe}`
                : "",
            ...selections,
            textes.awards_detail,
          ]
            .filter(Boolean)
            .join(" · ")}
          // La coche : seulement une fois le projet envoyé en lecture (11/12, Sarah) — un PDF
          // déposé sans être parti laissait croire que tout était fait.
          fait={etat.scenarioEnvoye}
          ouverte={ouverte === "scenario" || ouverte === "prix"}
          surClic={() => basculer("scenario")}
          large
          marque={
            <>
              {marque("has_awards") ?? marque("awards_detail")}
              {/* L'avion de « Envoyer » (11/12, Sarah : « une icône qui dit aussi envoi de document ») :
                  rouge tant que le projet n'est pas parti en lecture, gris ensuite ; il ne bouge pas. */}
              <svg
                className={etat.scenarioEnvoye ? s.avion : `${s.avion} ${s.avionRouge}`}
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M21.5 2.5 2.5 10.2l7.1 2.6 2.6 7.1 9.3-17.4Z" />
                <path d="M9.6 12.8 21.5 2.5" />
              </svg>
            </>
          }
        >
          {scenario}
          {/* Les prix et sélections, sous le scénario (05/12, Sarah : « il n'y a pas grand-chose
              dans la case scénario », titre « Scénario & prix ») ; la coche ne dépend que du scénario. */}
          <label className={deposer.question}>
            <span>Ton projet a-t-il eu des prix ou des sélections ?</span>
            <span className={deposer.interrupteur}>
              <input
                type="checkbox"
                aria-label="Ton projet a-t-il eu des prix ou des sélections ?"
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
              {/* « Autres prix (facultatif) » s'écrit en gris dans le cadre (Sarah, 05/12). */}
              {selections.length === 0 && <span>Lesquels ?</span>}
              <textarea
                className={s.champ}
                rows={3}
                aria-label={selections.length > 0 ? "Autres prix (facultatif)" : undefined}
                placeholder={selections.length > 0 ? "Autres prix (facultatif)" : "Festival, année, prix obtenu…"}
                value={textes.awards_detail}
                onChange={ecrire("awards_detail")}
                onBlur={() => sortir("awards_detail")}
              />
            </label>
          )}
        </Ligne>
        <Ligne
          titre="Le StoryPitch"
          resume={etat.storyPitch ? "" : "Deux minutes face caméra pour donner envie de lire ton scénario."}
          fait={etat.storyPitch}
          ouverte={ouverte === "storypitch"}
          surClic={() => basculer("storypitch")}
        >
          {storyPitch}
        </Ligne>
        <Ligne
          titre="Mon équipe"
          resume=""
          fait={etat.equipe > 0}
          ouverte={ouverte === "equipe"}
          surClic={() => basculer("equipe")}
        >
          {equipe}
        </Ligne>
      </div>
    </div>
  );
}

/** Une ligne de la fiche : fermée, son nom et ce qu'elle contient ; ouverte, son champ. Avec `href`, elle mène à une page. */
// La gerbe du point de « Mes projets » (BarreNav), à la taille du « + ».
const COULEURS_ETINCELLES = ["var(--rouge-wfg)", "#ffd166", "#ff8a5c", "#f0a030"];
const ETINCELLES = Array.from({ length: 14 }, (_, k) => {
  const angle = (k / 14) * Math.PI * 2;
  const rayon = 24 + ((k * 7) % 5) * 2; // la ligne coupe ce qui déborde
  return {
    dx: `${Math.round(Math.cos(angle) * rayon)}px`,
    dy: `${Math.round(Math.sin(angle) * rayon)}px`,
    couleur: COULEURS_ETINCELLES[k % 4],
  };
});

export function Ligne({
  titre,
  resume,
  fait,
  ouverte = false,
  surClic,
  href,
  marque,
  large = false,
  etincelles = false,
  children,
}: {
  titre: string;
  resume: ReactNode;
  fait: boolean;
  ouverte?: boolean;
  surClic?: () => void;
  href?: string;
  marque?: ReactNode;
  /** Un gros morceau (mots-clés, scénario, personnages) : toute la largeur de la ligne. */
  large?: boolean;
  /** Le « + » en rouge, avec la gerbe du point de « Mes projets » (05/12, Sarah : les mots-clés). */
  etincelles?: boolean;
  children?: ReactNode;
}) {
  const brille = etincelles && !fait;
  const tete = (
    <>
      <span className={fait ? s.pastilleFaite : brille ? `${s.pastille} ${s.pastilleBrille}` : s.pastille} aria-hidden="true">
        {fait ? "✓" : "+"}
        {brille &&
          ETINCELLES.map((e, i) => (
            <i key={i} style={{ "--dx": e.dx, "--dy": e.dy, background: e.couleur } as CSSProperties} />
          ))}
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
