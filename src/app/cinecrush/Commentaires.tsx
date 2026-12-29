import Link from "next/link";
import formStyles from "@/components/form.module.css";
import AvatarMembre from "@/components/AvatarMembre";
import { basculerPouce, commenterCineCrush, retirerMonCommentaire } from "./actions";
import styles from "./cinecrush.module.css";

export type Avis = {
  id: string;
  parent_id: string | null;
  auteur_id: string;
  contenu: string;
  statut: string;
  cree_le: string;
  auteur: { full_name: string | null } | null;
  /** La photo du signataire, ou la lettre de son métier (posée par la page). */
  avatar?: { src: string | null; lettre: string };
  /** Le prénom de celui qui l'a invité sur WeFilmGood (25/12, Sarah). */
  invitePar?: string;
  /** Le nombre de pouces, et si le mien y est. */
  pouces?: number;
  pouceDeMoi?: boolean;
};

const quand = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/**
 * Les avis sous le StoryPitch : tout membre connecté écrit, signé de son
 * prénom et de son nom ; l'auteur du projet répond (en rouge) ; chacun peut
 * retirer le sien. Un commentaire mis de côté par le filtre n'est visible
 * que de son auteur, en pointillé, le temps que l'administration tranche.
 * Depuis le 07/12 (Sarah, « le système de YouTube ») : la photo ronde du
 * signataire à gauche, un pouce avec son nombre sous chaque avis, « Répondre »
 * sous chaque réponse aussi, et les réponses repliées sous leur nombre.
 */
export default function Commentaires({
  cinecrushId,
  auteurProjetId,
  moi,
  avis,
  total,
  tri,
  montres,
  reste,
  erreur,
  attente,
}: {
  /** Le nombre d'avis publiés, affichés ou non. */
  total: number;
  /** Le tri en cours ; la page a déjà rangé et coupé la liste (26/12). */
  tri: "apprecies" | "recents";
  /** Combien d'avis sont montrés, et combien restent à montrer. */
  montres: number;
  reste: number;
  cinecrushId: string;
  auteurProjetId: string;
  moi: string;
  avis: Avis[];
  erreur?: string;
  attente?: boolean;
}) {
  const racines = avis.filter((a) => !a.parent_id);
  const reponsesDe = (id: string) => avis.filter((a) => a.parent_id === id);

  // `debut` : le « @Prénom Nom » posé d'avance quand on répond à une réponse,
  // comme sur YouTube (07/12, Sarah : « coller au plus près »).
  const Formulaire = ({ parentId, debut }: { parentId?: string; debut?: string }) => (
    <form action={commenterCineCrush} className={styles.formulaire}>
      <input type="hidden" name="cinecrush_id" value={cinecrushId} />
      {parentId && <input type="hidden" name="parent_id" value={parentId} />}
      <textarea
        name="contenu"
        maxLength={2000}
        required
        placeholder={parentId ? "Ta réponse" : "Ton avis sur ce StoryPitch"}
        aria-label={parentId ? "Ta réponse" : "Ton avis"}
        defaultValue={debut}
      />
      <button type="submit" className={styles.envoyer}>
        {parentId ? "Répondre" : "Publier mon avis"}
      </button>
    </form>
  );

  // Une réponse à une réponse se range dans le même fil, sous l'avis de
  // départ (`racineId`) : un seul niveau, comme sur YouTube.
  const Un = ({ a, reponse = false, racineId }: { a: Avis; reponse?: boolean; racineId?: string }) => {
    const reponses = reponse ? [] : reponsesDe(a.id);
    const estAuteurProjet = a.auteur_id === auteurProjetId;
    const estMoi = a.auteur_id === moi;
    const enAttente = a.statut === "en_attente";
    return (
      <li
        className={`${styles.avis} ${estAuteurProjet ? styles.avisAuteurProjet : ""} ${enAttente ? styles.enAttente : ""}`}
      >
        <div className={styles.rangee}>
        <AvatarMembre
          src={a.avatar?.src ?? null}
          lettre={a.avatar?.lettre ?? "?"}
          nom={a.auteur?.full_name ?? undefined}
          taille={reponse ? 28 : 40}
        />
        <div className={styles.corps}>
        <p className={styles.qui}>
          <strong>{a.auteur?.full_name ?? "Un membre"}</strong>
          {estAuteurProjet ? " · l'auteur du projet" : ""} · {quand(a.cree_le)}
          {enAttente ? " · en attente de relecture, visible de toi seul" : ""}
        </p>
        {a.invitePar && <p className={styles.invitePar}>Invité par {a.invitePar}</p>}
        <p className={styles.texte}>{a.contenu}</p>
        <div className={styles.gestes}>
          {!enAttente && (
            <form action={basculerPouce}>
              <input type="hidden" name="id" value={a.id} />
              <button
                type="submit"
                className={`${styles.pouce} ${a.pouceDeMoi ? styles.pouceDeMoi : ""}`}
                aria-label="Pouce"
                aria-pressed={!!a.pouceDeMoi}
              >
                <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
                  <path
                    d="M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3zm0 0 4-8a2 2 0 0 1 2 2v4h5.5a2 2 0 0 1 2 2.4l-1.2 6A2 2 0 0 1 17.3 20H7"
                    fill={a.pouceDeMoi ? "currentColor" : "none"}
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </svg>
                {a.pouces ? <span>{a.pouces}</span> : null}
              </button>
            </form>
          )}
          {!enAttente && (
            <details className={styles.repondre}>
              <summary>Répondre</summary>
              <Formulaire
                parentId={reponse ? racineId : a.id}
                debut={reponse && a.auteur?.full_name ? `@${a.auteur.full_name} ` : undefined}
              />
            </details>
          )}
          {estMoi && (
            <form action={retirerMonCommentaire}>
              <input type="hidden" name="id" value={a.id} />
              <button type="submit">Retirer</button>
            </form>
          )}
        </div>
        {/* Les réponses, repliées sous leur nombre ; dépliées d'avance si
            l'une d'elles est de moi, pour que je retrouve ce que j'écris. */}
        {reponses.length > 0 && (
          <details className={styles.fil} open={reponses.some((r) => r.auteur_id === moi)}>
            <summary>
              {reponses.length} réponse{reponses.length > 1 ? "s" : ""}
            </summary>
            <ul className={styles.reponses}>
              {reponses.map((r) => (
                <Un key={r.id} a={r} reponse racineId={a.id} />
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
    <section id="commentaires" className={styles.commentaires}>
      <h2>Les avis{total ? ` (${total})` : ""}</h2>
      {erreur === "vide" && <p className={formStyles.error}>Écris quelque chose avant de publier.</p>}
      {erreur === "semaine" && (
        <p className={formStyles.error}>Ce CinéCrush n&apos;est plus celui de la semaine : les avis sont fermés.</p>
      )}
      {attente && (
        <p className={formStyles.hint}>
          Ton avis a été mis de côté pour relecture par l&apos;équipe ; il paraîtra une fois relu.
        </p>
      )}
      <Formulaire />
      {racines.length === 0 ? (
        <p className={formStyles.hint}>Pas encore d&apos;avis : le premier est à toi.</p>
      ) : (
        <>
          {/* Le tri de YouTube (26/12, Sarah). Libellés proposés par moi. */}
          <p className={styles.tri}>
            Trier par{" "}
            <Link href="/cinecrush/semaine#commentaires" aria-current={tri === "apprecies" ? "true" : undefined} scroll={false}>
              Les plus appréciés
            </Link>
            <Link
              href="/cinecrush/semaine?tri=recents#commentaires"
              aria-current={tri === "recents" ? "true" : undefined}
              scroll={false}
            >
              Les plus récents
            </Link>
          </p>
          <ul className={styles.liste}>
            {racines.map((a) => (
              <Un key={a.id} a={a} />
            ))}
          </ul>
          {reste > 0 && (
            <p className={styles.suite}>
              <Link
                href={`/cinecrush/semaine?${tri === "recents" ? "tri=recents&" : ""}voir=${montres + 20}#commentaires`}
                scroll={false}
              >
                Afficher plus d&apos;avis
              </Link>
            </p>
          )}
        </>
      )}
    </section>
  );
}
