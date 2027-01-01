import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import AvatarMembre from "@/components/AvatarMembre";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { nomDuMois } from "@/lib/cinecrush-mois";
import { CINECRUSH_OUVERT, CINECRUSH_VISIBLE, PREMIER_MOIS_SLATE, PROJET_ESSAI_CINECRUSH, PROJETS_VITRINE } from "@/lib/cinecrush-ouvert";
import { SLATE_EXEMPLE, palmaresDEssai, slateDuMois, type LigneSlate } from "@/lib/cinecrush-slate";
import { clientProfils, createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { avatarsDe, type AvatarDe } from "../../mes-messages/avatars";
import avisStyles from "../cinecrush.module.css";
import Partager from "./Partager";
import TrailerFilm from "./TrailerFilm";
import styles from "./slate.module.css";


/**
 * Le CinéCrush Line-up (27/12/2026, maquette et décisions de Sarah) : la page
 * de fin de mois. Les quatre projets du mois classés par note moyenne, un
 * mois par page, une fois la quatrième semaine finie.
 *
 *   - Sans compte (lien « Partager ce palmarès ») : le classement, l'image,
 *     le titre, le PRÉNOM de l'auteur et la note seule. Ni vidéo, ni nom
 *     (« Pas le nom dans un premier temps »), ni nombre de votes (« la note
 *     seule pour le public »), ni avis.
 *   - Membre connecté : en plus, le nombre de votes, les votes par pays, le
 *     long métrage de la semaine (son titre seulement : « sa semaine
 *     seulement »), les avis à relire sans pouvoir en écrire (« Oui, les
 *     relire ») et « Contacter l'auteur » — la messagerie applique ses règles ;
 *     depuis le 30/12, le bouton ne se montre que la semaine où le projet est
 *     à l'affiche.
 *
 * Avant le lancement, la page n'existe que pour l'administration ;
 * /cinecrush/slate?exemple=1 lui montre le rendu avec des projets fictifs.
 *
 * Maquette de Sarah du 29/12/2026 (« Je voudrais vraiment que cela ressemble
 * à cette maquette ») : le premier du mois dans une grande carte au liseré
 * doré à gauche (« Coup de cœur du mois », « Audience & Territoires »), les
 * suivants en cartes à droite, la barre du haut avec les mois et le partage.
 * « Pour un talent qui n'est pas connecté, les 4 images sont floutées » : le
 * serveur fabrique le flou, la page du visiteur ne reçoit jamais l'original.
 * L'administration voit cette vue par ?apercu=1.
 * Laissés de côté, faute d'exister : l'accès Pro payant, les filtres par
 * genre, la vidéo dans la carte. Nom complet, votes et pays restent aux
 * membres (décisions du 27/12).
 *
 * Double emploi (29/12/2026, Sarah) : la même page, ouverte par le Menu à
 * l'adresse /cinecrush, montre le mois EN COURS — la grande carte au projet
 * de la semaine (« Projet de la semaine · Votes ouverts »), les autres
 * projets du mois à droite, sans note ni nombre de votes (« le nombre de voix
 * définitif n'est visible qu'à la fin du mois mais on peut voir le nombre de
 * pays, d'avis »). Le mois fini, elle se fige en palmarès et rejoint les
 * archives, que l'on parcourt par les mois de la barre. La page de vote de
 * la semaine est à /cinecrush/semaine.
 */

/** Le drapeau d'un pays, à partir de son code à deux lettres. */
const drapeau = (code: string | null) =>
  code && /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "";


const dateCourte = (iso: string) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
const quand = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const noteDite = (note: number) => note.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Le nombre d'avis montrés à la fois, comme sur la page de la semaine. */
const PAQUET_AVIS = 20;

function Etoiles({ note }: { note: number }) {
  const pleines = Math.round(note);
  return (
    <span className={styles.etoiles} aria-hidden="true">
      {"★".repeat(pleines)}
      <i>{"★".repeat(5 - pleines)}</i>
    </span>
  );
}

type AvisPasse = {
  id: string;
  parent_id: string | null;
  auteur_id: string;
  contenu: string;
  cree_le: string;
  nom?: string | null;
  avatar?: AvatarDe;
  pouces?: number;
};

/**
 * Les avis d'une semaine passée, à relire : mêmes signatures et même ordre
 * que sur la page de la semaine (les plus appréciés d'abord), mais ni pouce
 * à donner, ni réponse, ni nouvel avis.
 */
async function AvisPasses({
  ligne,
  adresse,
  voir,
}: {
  ligne: LigneSlate;
  /** L'adresse de la page avec ces avis ouverts, sans le nombre à montrer. */
  adresse: string;
  voir: number;
}) {
  const supabase = await createClient();
  const { data: bruts } = await supabase
    .from("cinecrush_commentaires")
    .select("id, parent_id, auteur_id, contenu, cree_le")
    .eq("cinecrush_id", ligne.id)
    .eq("statut", "publie")
    .order("cree_le", { ascending: true })
    .returns<AvisPasse[]>();
  const tous = bruts ?? [];
  const { data: pouces } = tous.length
    ? await supabase
        .from("cinecrush_pouces")
        .select("commentaire_id")
        .in("commentaire_id", tous.map((a) => a.id))
        .returns<{ commentaire_id: string }[]>()
    : { data: [] as { commentaire_id: string }[] };
  for (const a of tous) a.pouces = (pouces ?? []).filter((p) => p.commentaire_id === a.id).length;

  const racines = tous
    .filter((a) => !a.parent_id)
    .sort((x, y) => (y.pouces ?? 0) - (x.pouces ?? 0) || y.cree_le.localeCompare(x.cree_le));
  const montrees = racines.slice(0, voir);
  const ouvertes = new Set(montrees.map((a) => a.id));
  const affiches = [...montrees, ...tous.filter((a) => a.parent_id && ouvertes.has(a.parent_id))];

  // Un CinéFan signe de son prénom seul (07/12, Sarah), comme sur la page de
  // la semaine ; le serveur lit les profils, fermés aux membres (0258).
  const ids = [...new Set(affiches.map((a) => a.auteur_id))];
  const [{ data: profils }, photos] = await Promise.all([
    ids.length
      ? clientProfils(supabase).from("profiles").select("id, full_name, first_name, category").in("id", ids)
      : Promise.resolve({ data: [] }),
    avatarsDe(supabase, ids),
  ]);
  const nomDe = new Map(
    ((profils ?? []) as { id: string; full_name: string | null; first_name: string | null; category: string | null }[]).map(
      (p) => [
        p.id,
        p.category === "cinephile" ? p.first_name?.trim() || p.full_name?.trim().split(/\s+/)[0] || null : p.full_name,
      ],
    ),
  );
  for (const a of affiches) {
    a.nom = nomDe.get(a.auteur_id) ?? null;
    a.avatar = photos.get(a.auteur_id) ?? { src: null, lettre: "?" };
  }

  const Un = ({ a, reponse = false }: { a: AvisPasse; reponse?: boolean }) => {
    const reponses = reponse ? [] : affiches.filter((r) => r.parent_id === a.id);
    const estAuteurProjet = a.auteur_id === ligne.auteurId;
    return (
      <li className={`${avisStyles.avis} ${estAuteurProjet ? avisStyles.avisAuteurProjet : ""}`}>
        <div className={avisStyles.rangee}>
          <AvatarMembre
            src={a.avatar?.src ?? null}
            lettre={a.avatar?.lettre ?? "?"}
            nom={a.nom ?? undefined}
            taille={reponse ? 28 : 40}
          />
          <div className={avisStyles.corps}>
            <p className={avisStyles.qui}>
              <strong>{a.nom ?? "Un membre"}</strong>
              {estAuteurProjet ? " · l'auteur du projet" : ""} · {quand(a.cree_le)}
            </p>
            <p className={avisStyles.texte}>{a.contenu}</p>
            {reponses.length > 0 && (
              <details className={avisStyles.fil}>
                <summary>
                  {reponses.length} réponse{reponses.length > 1 ? "s" : ""}
                </summary>
                <ul className={avisStyles.reponses}>
                  {reponses.map((r) => (
                    <Un key={r.id} a={r} reponse />
                  ))}
                </ul>
              </details>
            )}
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className={styles.lesAvis} id={`avis-${ligne.id}`}>
      <ul className={avisStyles.liste}>
        {montrees.map((a) => (
          <Un key={a.id} a={a} />
        ))}
      </ul>
      {racines.length > montrees.length && (
        <p className={avisStyles.suite}>
          <Link href={`${adresse}&voir=${voir + PAQUET_AVIS}#avis-${ligne.id}`} scroll={false}>
            Afficher plus d&apos;avis
          </Link>
        </p>
      )}
    </div>
  );
}

export type ParamsTableau = { mois?: string; exemple?: string; avis?: string; voir?: string; apercu?: string };

export default async function Tableau({
  params,
  enDirect = false,
  titre: titreDePage,
  aide,
  bas,
}: {
  params: ParamsTableau;
  /** Sans mois demandé : le mois en cours (le Menu) plutôt que le dernier palmarès. */
  enDirect?: boolean;
  titre: string;
  /** Pour le visiteur sans compte : la présentation, derrière le « ? » du titre. */
  aide?: ReactNode;
  /** … et ce qui vient sous le tableau. */
  bas?: ReactNode;
}) {
  const { mois, exemple, avis: avisOuverts, voir, apercu } = params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: administre } = user ? await supabase.rpc("is_admin") : { data: false };
  const estAdmin = administre === true;
  // Un CinéFan n'écrit pas à l'auteur depuis le tableau (29/12, Sarah : « Oui,
  // retire-le ») : il donne son avis en public, sous le CinéCrush.
  const { data: moi } = user
    ? await clientProfils(supabase).from("profiles").select("category").eq("id", user.id).maybeSingle<{ category: string | null }>()
    : { data: null };
  const cinefan = moi?.category === "cinephile";

  // Avant le lancement : le palmarès d'un mois fini est à l'administration
  // seule ; le mois en cours se montre à tous, avec le seul faux projet d'essai
  // — ou, tant qu'on est avant le premier vrai mois, avec tous ses faux projets
  // (29/12, Sarah : « afficher la présentation de janvier »).
  const direct = enDirect && exemple !== "1";
  const essaiSeul = !CINECRUSH_OUVERT && !estAdmin;
  if (essaiSeul && !(direct && CINECRUSH_VISIBLE)) notFound();
  // Tant qu'aucun mois n'est fini (29/12, Sarah : « J'ai erreur 404 »),
  // l'administration voit l'exemple fictif plutôt qu'une page introuvable.
  const reel =
    estAdmin && exemple === "1"
      ? null
      : await slateDuMois(mois, {
          enDirect: direct,
          seulementProjet: essaiSeul ? PROJET_ESSAI_CINECRUSH : undefined,
          toutAvant: PREMIER_MOIS_SLATE,
          aVenir: estAdmin,
        });
  const fictif = estAdmin && !reel && !direct;
  // L'exemple : les faux projets programmés, en palmarès de décembre terminé
  // (29/12, Sarah) ; à défaut, quatre projets sans nom.
  const essai = fictif ? await palmaresDEssai(PROJETS_VITRINE) : null;
  const slate = reel ?? essai ?? (fictif ? SLATE_EXEMPLE : null);
  if (!slate) notFound();
  // Les mois d'essai, d'avant le premier Slate, restent à l'administration.
  const montrable = (m: string) => estAdmin || m >= PREMIER_MOIS_SLATE;
  if (essaiSeul && !slate.enDirect) notFound();
  if (!slate.enDirect && !montrable(slate.mois)) notFound();
  const vivant = slate.enDirect;

  // ?apercu=1 : l'administration voit la page comme un visiteur sans compte.
  const commeVisiteur = estAdmin && apercu === "1";
  const membre = !!user && !commeVisiteur;
  const finis = slate.moisFinis.filter(montrable);
  const place = vivant ? finis.length : finis.indexOf(slate.mois);
  // L'administration passe du mois en cours au mois suivant, pour voir ce qui est programmé.
  const suivant = (m: string) => {
    const d = new Date(`${m}-15T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + 1);
    return d.toISOString().slice(0, 7);
  };
  const moisAVenir = vivant && slate.mois !== slate.moisEnCours;
  const avant = moisAVenir ? (slate.enAvance ? null : slate.moisEnCours) : !essaiSeul && place > 0 ? finis[place - 1] : null;
  // Après le dernier palmarès vient le mois en cours, celui qu'ouvre le Menu.
  const apres = vivant
    ? estAdmin && !moisAVenir
      ? suivant(slate.mois)
      : null
    : place < 0
      ? null
      : place < finis.length - 1
        ? finis[place + 1]
        : slate.moisEnCours;
  const versMois = (m: string) => (m === slate.moisEnCours ? "/cinecrush" : `/cinecrush?mois=${m}`);
  const ici = `/cinecrush?mois=${slate.mois}`;
  const combien = Math.min(Math.max(Number.parseInt(voir ?? "", 10) || PAQUET_AVIS, PAQUET_AVIS), 2000);

  // L'exemple fictif emprunte l'image du faux projet d'essai, pour que la
  // page se voie avec ses images : nette pour un membre, floutée sinon.
  let imageExemple: string | null = null;
  if (fictif && !essai) {
    if (!membre) imageExemple = "/api/cinecrush/vitrine?quoi=ecran";
    else {
      const admin = createAdminClient();
      const { data: fichiers } = admin
        ? await admin.from("project_files").select("storage_path").eq("project_id", PROJET_ESSAI_CINECRUSH).eq("kind", "vignette").limit(1)
        : { data: null };
      const chemin = (fichiers?.[0] as { storage_path: string } | undefined)?.storage_path;
      if (admin && chemin) imageExemple = (await admin.storage.from("project-media").createSignedUrl(chemin, 60 * 60)).data?.signedUrl ?? null;
    }
  }
  const imageDe = (l: LigneSlate) =>
    fictif && !essai ? imageExemple : membre ? l.vignette : l.vignette ? `/api/cinecrush/vitrine?quoi=slate&id=${l.id}` : null;

  // Avant le lancement, les faux projets du mois s'ouvrent tous, pas seulement
  // celui de la semaine (01/01/2027, Sarah : « laisse les 4 projets visibles.
  // Déverrouille », « Juste s'ouvrir ») : la page du projet, sans le vote.
  // Pour l'administration seule : la base ne donne la fiche et le StoryPitch
  // d'un projet aux autres membres que la semaine de son CinéCrush.
  const ouvreSaPage = (l: LigneSlate) =>
    !CINECRUSH_OUVERT && estAdmin === true && vivant && membre && !!l.projetId && l.etat !== "encours" && slate.mois < PREMIER_MOIS_SLATE;
  const image = (l: LigneSlate, className: string) => {
    const src = imageDe(l);
    // eslint-disable-next-line @next/next/no-img-element
    const vue = src ? <img src={src} alt="" className={className} /> : <span className={className} aria-hidden="true" />;
    return ouvreSaPage(l) ? (
      <Link href={`/cinecrush/semaine?projet=${l.projetId}`} aria-hidden="true" tabIndex={-1}>
        {vue}
      </Link>
    ) : (
      vue
    );
  };
  // Le film de la semaine, pour mémoire (30/12/2026, Sarah) : son titre, son
  // réalisateur et son trailer une fois la semaine finie — jamais le film
  // lui-même, visible la seule semaine du vote. Pendant la semaine, « Film
  // surprise » seul, pour que chacun sache qu'il y en a un.
  const filmDe = (l: LigneSlate) => {
    if (membre && l.filmDetail) {
      return (
        <div className={styles.filmMemo}>
          <span
            className={styles.filmAffiche}
            style={/^[0-9a-f-]{36}$/i.test(l.id) ? { backgroundImage: `url(/api/films/affiche-cinecrush?id=${l.id})` } : undefined}
            aria-hidden="true"
          />
          <span className={styles.filmTexte}>
            <i>Film surprise</i>
            <b>{l.filmDetail.titre}</b>
            {l.filmDetail.infos && <span>{l.filmDetail.infos}</span>}
          </span>
          {l.filmDetail.trailer && <TrailerFilm adresse={l.filmDetail.trailer} titre={l.filmDetail.titre} />}
        </div>
      );
    }
    if (l.etat === "encours" && l.aFilm) {
      return (
        <div className={styles.filmMemo}>
          <span className={styles.filmAffiche} aria-hidden="true">
            ?
          </span>
          <span className={styles.filmTexte}>
            <i>Film surprise</i>
          </span>
        </div>
      );
    }
    return null;
  };

  // 30/12 (Sarah) : « Contacter l'auteur » seulement pendant la semaine où le
  // projet est à l'affiche (« Ce n'est possible gratuitement QUE pendant sa
  // semaine à l'affiche »), sur le mois en cours comme sur un mois fini. C'est
  // déjà la règle de la messagerie (peut_ecrire_sur_projet : le premier
  // message à l'auteur du CinéCrush de la semaine) ; avant, le bouton restait
  // sur les semaines finies et menait à un message refusé.
  const contacter = (l: LigneSlate, large = false) => {
    if (l.etat !== "encours" || cinefan) return null;
    const classe = `${styles.contacter} ${large ? styles.contacterLarge : ""}`;
    if (fictif) return <span className={classe}>Contacter l&apos;auteur</span>;
    if (l.auteurId === user?.id) return null;
    return (
      <Link href={membre ? `/mes-messages/nouveau?projet=${l.projetId}` : `/connexion?next=${encodeURIComponent(ici)}`} className={classe}>
        Contacter l&apos;auteur
      </Link>
    );
  };
  const titre = (l: LigneSlate) => (
    <>
      {l.etat === "encours" ? (
        <Link href="/cinecrush/semaine">{l.titre}</Link>
      ) : ouvreSaPage(l) ? (
        <Link href={`/cinecrush/semaine?projet=${l.projetId}`}>{l.titre}</Link>
      ) : membre && !fictif && l.projetId ? (
        <Link href={`/projet/${l.projetId}`}>{l.titre}</Link>
      ) : (
        l.titre
      )}
      {l.prenom ? ` — ${l.prenom}` : ""}
    </>
  );
  const lireAvis = (l: LigneSlate) =>
    membre && l.avis > 0 && !(avisOuverts === l.id && !fictif) ? (
      <p className={styles.avis}>
        {fictif ? (
          <u>Lire les {l.avis} avis</u>
        ) : (
          <Link href={`${ici}&avis=${l.id}#avis-${l.id}`} scroll={false}>
            Lire {l.avis > 1 ? `les ${l.avis} avis` : "l'avis"}
          </Link>
        )}
      </p>
    ) : null;
  const votesDits = (n: number) => `${n.toLocaleString("fr-FR")} vote${n > 1 ? "s" : ""}`;

  // Pendant le mois, la grande carte est au projet de la semaine ; à défaut
  // (un cinquième dimanche), à la dernière semaine passée. Le mois fini, au
  // mieux noté.
  const vedette = vivant
    ? (slate.lignes.find((l) => l.etat === "encours") ?? slate.lignes.filter((l) => l.etat === "passee").pop() ?? slate.lignes[0])
    : slate.lignes[0];
  const premier: LigneSlate | undefined = vedette;
  const suivants = slate.lignes.filter((l) => l !== vedette);
  const ouvert = (l: LigneSlate) => membre && !fictif && avisOuverts === l.id && l.avis > 0;
  const plusDeVotes = Math.max(1, ...(premier?.pays ?? []).map((p) => p.votes));
  // Pendant le mois : le nombre d'avis et de pays, jamais celui des votes.
  const enCoursDit = (l: LigneSlate) =>
    [l.avis > 0 ? `${l.avis} avis` : "", l.pays.length > 0 ? `${l.pays.length} pays` : ""].filter(Boolean).join(" · ");

  return (
    <PageShell enTeteAnime connecte={!!user}>
      {fictif && (
        <p className={formStyles.hint}>
          Exemple : ces projets sont fictifs, toi seule les vois. Rien n&apos;est enregistré.
        </p>
      )}
      <div className={styles.barre}>
        {/* Comme sur la maquette (29/12, Sarah : « Line-up en petit à côté du
            mot CinéCrush et "?" avec le texte ») : le titre, son étiquette et,
            pour le visiteur, la présentation rangée derrière un « ? ». */}
        <div className={styles.marque}>
          <h1>{titreDePage.replace(/ Line-up$/, "")}</h1>
          <i>Line-up</i>
          {aide && (
            <details className={styles.aide}>
              <summary aria-label="Qu'est-ce que le CinéCrush ?">?</summary>
              <div>{aide}</div>
            </details>
          )}
        </div>
        <span className={styles.lesMois}>
          {avant && !fictif && (
            <Link href={versMois(avant)} aria-label={nomDuMois(avant)}>
              ‹ {nomDuMois(avant)}
            </Link>
          )}
          {/* L'administration rejoint d'ici le palmarès d'essai de décembre. */}
          {vivant && !avant && estAdmin && !commeVisiteur && (
            <Link href="/cinecrush?exemple=1">‹ {nomDuMois("2026-12")}</Link>
          )}
          <b>{nomDuMois(slate.mois)}</b>
          {apres && (!fictif || essai) && (
            <Link href={versMois(apres)} aria-label={nomDuMois(apres)}>
              {nomDuMois(apres)} ›
            </Link>
          )}
        </span>
        <Partager chemin={ici} titre={`CinéCrush Line-up — ${nomDuMois(slate.mois)}`} />
      </div>

      {premier && (
      <div className={styles.planche}>
        <article className={styles.coup}>
          {vivant ? (
            // « Coup de cœur du mois » n'apparaît qu'une fois le mois terminé (29/12, Sarah).
            <p className={styles.coupBadge}>Projet de la semaine{premier.etat === "encours" ? " · Votes ouverts" : ""}</p>
          ) : (
            <p className={styles.coupBadge}>Coup de cœur du mois · Rang #1 (vote du public)</p>
          )}
          {premier.etat === "encours" ? (
            // Le projet de la semaine s'ouvre comme une vidéo (29/12, Sarah : « je
            // devrais voir un bouton play et les étoiles ») : la page de vote.
            <Link href="/cinecrush/semaine" className={styles.coupEcran} aria-hidden="true" tabIndex={-1}>
              {image(premier, styles.coupImage)}
              <span className={styles.coupPlay}>▶</span>
            </Link>
          ) : (
            image(premier, styles.coupImage)
          )}
          <h2 className={styles.coupTitre}>
            {titre(premier)}
          </h2>
          <p className={styles.sous}>semaine du {dateCourte(premier.semaine)}</p>
          {premier.note !== null && (
            <p className={styles.pastille}>
              <Etoiles note={premier.note} /> {noteDite(premier.note)} / 5
              {/* Le mois terminé, le nombre de votes et de pays se montre à tous (29/12, Sarah : « Montre-les dès le premier palmarès »). */}
              {` · ${votesDits(premier.votes)}`}
              {premier.pays.length > 0 && ` · ${premier.pays.length} pays`}
            </p>
          )}
          {vivant && membre && enCoursDit(premier) && <p className={styles.pastille}>{enCoursDit(premier)}</p>}
          {premier.etat === "encours" && (
            <Link href="/cinecrush/semaine" className={styles.coupEtoiles} aria-label="Donner ma note">
              ☆☆☆☆☆
            </Link>
          )}
          {premier.etat === "encours" && (
            <Link href="/cinecrush/semaine" className={styles.voter}>
              {premier.aFilm ? "Valide ton vote pour voir le film surprise" : "Valide ton vote"}
            </Link>
          )}
          {!vivant && membre && premier.pays.length > 0 && (
            <div className={styles.territoires}>
              <h3>Audience &amp; Territoires · {premier.pays.length} pays</h3>
              <ul>
                {premier.pays.slice(0, 4).map((p) => (
                  <li key={p.nom}>
                    <span>
                      {drapeau(p.code)} {p.nom} : {votesDits(p.votes)}
                    </span>
                    <span className={styles.jauge}>
                      <i style={{ width: `${Math.round((p.votes / plusDeVotes) * 100)}%` }} />
                    </span>
                    <span className={styles.notePays}>{noteDite(p.note)} ★</span>
                  </li>
                ))}
              </ul>
              {premier.pays.length > 4 && <p>+ {premier.pays.length - 4} pays</p>}
            </div>
          )}
          {filmDe(premier)}
          {lireAvis(premier)}
          {contacter(premier, true)}
          {ouvert(premier) && <AvisPasses ligne={premier} adresse={`${ici}&avis=${premier.id}`} voir={combien} />}
        </article>

        <ol className={styles.suivants} start={2}>
          {suivants.map((l, i) => (
            <li key={l.id} className={styles.carte}>
              {vivant ? (
                <p className={`${styles.rang} ${styles.rangSemaine}`}>
                  semaine du {dateCourte(l.semaine)}
                  {membre && enCoursDit(l) && ` · ${enCoursDit(l)}`}
                </p>
              ) : (
                <p className={styles.rang}>
                  #{i + 2}
                  {l.note !== null && ` · ${noteDite(l.note)} ★`}
                  {` · ${votesDits(l.votes)}`}
                  {!membre && l.pays.length > 0 && ` · ${l.pays.length} pays`}
                </p>
              )}
              <div className={styles.carteCorps}>
                {image(l, styles.carteImage)}
                <div>
                  <h3 className={styles.carteTitre}>
                    {titre(l)}
                  </h3>
                  {!vivant && <p className={styles.sous}>semaine du {dateCourte(l.semaine)}</p>}
                  {membre && l.pays.length > 0 && (
                    <ul className={styles.pays}>
                      {l.pays.slice(0, 3).map((p) => (
                        <li key={p.nom}>
                          {drapeau(p.code)} {p.nom} {vivant ? "" : p.votes}
                        </li>
                      ))}
                      {l.pays.length > 3 && <li>+ {l.pays.length - 3} pays</li>}
                    </ul>
                  )}
                  {lireAvis(l)}
                </div>
              </div>
              {(filmDe(l) || contacter(l)) && (
                <div className={styles.cartePied}>
                  {filmDe(l) ?? <span />}
                  {contacter(l)}
                </div>
              )}
              {ouvert(l) && <AvisPasses ligne={l} adresse={`${ici}&avis=${l.id}`} voir={combien} />}
            </li>
          ))}
        </ol>
      </div>
      )}
      {bas}
    </PageShell>
  );
}
