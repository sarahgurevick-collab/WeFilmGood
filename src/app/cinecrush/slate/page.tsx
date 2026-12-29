import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AvatarMembre from "@/components/AvatarMembre";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { nomDuMois } from "@/lib/cinecrush-mois";
import { CINECRUSH_OUVERT, PREMIER_MOIS_SLATE } from "@/lib/cinecrush-ouvert";
import { SLATE_EXEMPLE, slateDuMois, type LigneSlate } from "@/lib/cinecrush-slate";
import { clientProfils } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { avatarsDe, type AvatarDe } from "../../mes-messages/avatars";
import avisStyles from "../cinecrush.module.css";
import Partager from "./Partager";
import styles from "./slate.module.css";

export const metadata: Metadata = { title: "CinéCrush Slate — WeFilmGood" };

/**
 * Le CinéCrush Slate (27/12/2026, maquette et décisions de Sarah) : la page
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
 *     relire ») et « Contacter l'auteur » — la messagerie applique ses règles.
 *
 * Avant le lancement, la page n'existe que pour l'administration ;
 * /cinecrush/slate?exemple=1 lui montre le rendu avec des projets fictifs.
 */

const dateCourte = (iso: string) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
const quand = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const moisSeul = (mois: string) =>
  new Date(`${mois}-15T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long" });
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

export default async function SlatePage({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string; exemple?: string; avis?: string; voir?: string }>;
}) {
  const { mois, exemple, avis: avisOuverts, voir } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: administre } = user ? await supabase.rpc("is_admin") : { data: false };
  const estAdmin = administre === true;

  // Avant le lancement : l'administration seule.
  if (!CINECRUSH_OUVERT && !estAdmin) notFound();
  // Tant qu'aucun mois n'est fini (29/12, Sarah : « J'ai erreur 404 »),
  // l'administration voit l'exemple fictif plutôt qu'une page introuvable.
  const reel = estAdmin && exemple === "1" ? null : await slateDuMois(mois);
  const fictif = estAdmin && !reel;
  const slate = reel ?? (fictif ? SLATE_EXEMPLE : null);
  if (!slate) notFound();
  // Les mois d'essai, d'avant le premier Slate, restent à l'administration.
  const montrable = (m: string) => estAdmin || m >= PREMIER_MOIS_SLATE;
  if (!montrable(slate.mois)) notFound();

  const membre = !!user;
  const place = slate.moisFinis.indexOf(slate.mois);
  const avant = place > 0 && montrable(slate.moisFinis[place - 1]) ? slate.moisFinis[place - 1] : null;
  const apres = place >= 0 && place < slate.moisFinis.length - 1 ? slate.moisFinis[place + 1] : null;
  const ici = `/cinecrush/slate?mois=${slate.mois}`;
  const combien = Math.min(Math.max(Number.parseInt(voir ?? "", 10) || PAQUET_AVIS, PAQUET_AVIS), 2000);

  const totalVotes = slate.lignes.reduce((s, l) => s + l.votes, 0);
  const totalAvis = slate.lignes.reduce((s, l) => s + l.avis, 0);
  const paysDuMois = new Set(slate.lignes.flatMap((l) => l.pays.map((p) => p.nom))).size;
  const meilleure = Math.max(...slate.lignes.map((l) => l.note ?? 0));

  return (
    <PageShell title="CinéCrush Slate" enTeteAnime connecte={membre}>
      {fictif && (
        <p className={formStyles.hint}>
          Exemple : ces projets sont fictifs, toi seule les vois. Rien n&apos;est enregistré.
        </p>
      )}
      <div className={styles.entete}>
        <div>
          {avant && !fictif && (
            <Link href={`/cinecrush/slate?mois=${avant}`} className={styles.bouton} aria-label={nomDuMois(avant)}>
              ‹ {moisSeul(avant)}
            </Link>
          )}
        </div>
        <div>
          <p className={styles.nom}>CinéCrush Slate</p>
          <h2 className={styles.mois}>{nomDuMois(slate.mois)}</h2>
        </div>
        <div>
          {apres && !fictif && (
            <Link href={`/cinecrush/slate?mois=${apres}`} className={styles.bouton} aria-label={nomDuMois(apres)}>
              {moisSeul(apres)} ›
            </Link>
          )}
        </div>
      </div>

      {membre && (
        <ul className={styles.chiffres}>
          <li>
            <span>Votes du mois</span>
            <b>{totalVotes.toLocaleString("fr-FR")}</b>
          </li>
          <li>
            <span>Avis écrits</span>
            <b>{totalAvis.toLocaleString("fr-FR")}</b>
          </li>
          <li>
            <span>Pays représentés</span>
            <b>{paysDuMois}</b>
          </li>
        </ul>
      )}

      <ol className={styles.classement}>
        {slate.lignes.map((l, i) => {
          const premier = l.note !== null && l.note === meilleure;
          const ouverts = membre && !fictif && avisOuverts === l.id && l.avis > 0;
          return (
            <li key={l.id} className={`${styles.ligne} ${premier ? styles.premier : ""}`}>
              <span className={styles.rang}>{i + 1}</span>
              {l.vignette ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={l.vignette} alt="" className={styles.image} />
              ) : (
                <span className={styles.image} aria-hidden="true" />
              )}
              <div>
                <h3 className={styles.titre}>
                  {membre && !fictif ? <Link href={`/projet/${l.projetId}`}>{l.titre}</Link> : l.titre}
                </h3>
                <p className={styles.sous}>
                  {l.prenom ? `${l.prenom} · ` : ""}semaine du {dateCourte(l.semaine)}
                </p>
                {l.note !== null && (
                  <p className={styles.note}>
                    <Etoiles note={l.note} /> {noteDite(l.note)} / 5
                    {membre && ` · ${l.votes.toLocaleString("fr-FR")} vote${l.votes > 1 ? "s" : ""}`}
                  </p>
                )}
                {membre && l.pays.length > 0 && (
                  <ul className={styles.pays}>
                    {l.pays.slice(0, 3).map((p) => (
                      <li key={p.nom}>
                        {p.nom} {p.votes}
                      </li>
                    ))}
                    {l.pays.length > 3 && <li>+ {l.pays.length - 3} pays</li>}
                  </ul>
                )}
                {membre && l.film && <p className={styles.sous}>Avec le long métrage : {l.film}</p>}
                {membre && l.avis > 0 && !ouverts && (
                  <p className={styles.sous}>
                    {fictif ? (
                      <u>Lire les {l.avis} avis</u>
                    ) : (
                      <Link href={`${ici}&avis=${l.id}#avis-${l.id}`} scroll={false}>
                        Lire {l.avis > 1 ? `les ${l.avis} avis` : "l'avis"}
                      </Link>
                    )}
                  </p>
                )}
              </div>
              {fictif ? (
                <span className={styles.bouton}>Contacter l&apos;auteur</span>
              ) : (
                l.auteurId !== user?.id && (
                  <Link
                    href={
                      membre
                        ? `/mes-messages/nouveau?projet=${l.projetId}`
                        : `/connexion?next=${encodeURIComponent(ici)}`
                    }
                    className={styles.bouton}
                  >
                    Contacter l&apos;auteur
                  </Link>
                )
              )}
              {ouverts && <AvisPasses ligne={l} adresse={`${ici}&avis=${l.id}`} voir={combien} />}
            </li>
          );
        })}
      </ol>

      <div className={styles.pied}>
        <Partager chemin={ici} titre={`CinéCrush Slate — ${nomDuMois(slate.mois)}`} />
      </div>
    </PageShell>
  );
}
