import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import styles from "./page.module.css";
import { createClient } from "@/lib/supabase/server";
import AvatarMembre from "@/components/AvatarMembre";
import { avatarsDe } from "./avatars";

type Conversation = {
  autre_id: string;
  autre_nom: string | null;
  projet_id: string | null;
  projet_titre: string | null;
  objet: string | null;
  dernier_corps: string;
  dernier_le: string;
  dernier_de_moi: boolean;
  non_lus: number;
};

type MessageEnAttente = {
  id: string;
  project_title: string | null;
  objet: string | null;
  created_at: string;
};

/**
 * Mes messages (03/10) : une conversation par correspondant et par
 * projet, avec les messages reçus et envoyés. Sans adhésion, on ne lit
 * rien et on ne sait pas qui a écrit : seul compte le fait qu'un message
 * attend, c'est la raison d'adhérer.
 */
export default async function MesMessagesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/connexion?next=/mes-messages");
  }

  const { data: adherent } = await supabase.rpc("a_une_adhesion_active", { p_profile_id: user.id });

  // Sans adhésion, la base ne renvoie que les conversations des projets
  // ouverts avec un soleil (Pack Soleils, 16/11, 0284).
  const conversations = ((await supabase.rpc("mes_conversations")).data as Conversation[] | null) ?? [];
  const projetsOuverts = new Set(conversations.map((c) => c.projet_id).filter(Boolean));
  // Hors projet : les talents dont le profil est ouvert avec un soleil (16/11).
  const profilsOuverts = new Set(conversations.filter((c) => !c.projet_id).map((c) => c.autre_id));
  // Les photos (20/10) : seulement avec une adhésion, comme les noms.
  const avatars = await avatarsDe(supabase, conversations.map((c) => c.autre_id));
  // Sans adhésion : les messages en attente, sans leur expéditeur.
  const enAttente =
    adherent === true
      ? []
      : (
          (((await supabase.from("mes_messages_recus").select("id, project_id, sender_id, project_title, objet, created_at, non_lu")).data as
            | (MessageEnAttente & { project_id: string | null; sender_id: string | null; non_lu: boolean })[]
            | null) ?? [])
        ).filter((m) =>
          m.project_id ? !projetsOuverts.has(m.project_id) : !(m.sender_id && profilsOuverts.has(m.sender_id)),
        )
        // Les non lus en tête (21/12, Sarah), puis du plus récent au plus ancien.
        .sort((a, b) => Number(b.non_lu) - Number(a.non_lu));

  return (
    <PageShell eyebrow="Mon profil" title="Mes messages" connecte nav="messages">
      {adherent === true || conversations.length > 0 ? (
        conversations.length === 0 ? (
          <p className={formStyles.hint}>Aucun message pour l&apos;instant.</p>
        ) : (
          <ul className={styles.liste}>
            {conversations.map((c) => (
              <li key={`${c.autre_id}-${c.projet_id ?? ""}`} className={`${styles.carte} ${styles.conversation}`}>
                {/* Toute la carte ouvre la conversation (le lien étiré) ; la photo et
                    le titre du projet sont deux liens à part, dans un autre onglet
                    (20/10, Sarah : retrouver de quel projet il s'agit). */}
                <Link
                  href={`/mes-messages/avec/${c.autre_id}${c.projet_id ? `?projet=${c.projet_id}` : ""}`}
                  className={styles.etire}
                  aria-label={`Ouvrir la conversation avec ${c.autre_nom ?? "ce membre"}`}
                />
                <Link
                  href={`/membres/${c.autre_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.lienPhoto}
                  title="Voir son profil"
                >
                  <AvatarMembre
                    src={avatars.get(c.autre_id)?.src ?? null}
                    lettre={avatars.get(c.autre_id)?.lettre ?? "?"}
                    nom={c.autre_nom ?? undefined}
                    taille={44}
                  />
                </Link>
                <div className={styles.contenu}>
                  <div className={styles.entete}>
                    <span className={styles.projet}>
                      {c.autre_nom ?? "Un membre"}
                      {c.non_lus > 0 && <span className={styles.pastille}>{c.non_lus}</span>}
                    </span>
                    <span className={styles.date}>
                      {new Date(c.dernier_le).toLocaleDateString("fr-FR")}
                    </span>
                  </div>
                  {(c.projet_titre || c.objet) && (
                    <p className={formStyles.hint} style={{ margin: "0 0 6px" }}>
                      {c.projet_titre ? (
                        <>
                          À propos de «{" "}
                          <Link href={`/projet/${c.projet_id}`} target="_blank" rel="noopener noreferrer" className={styles.lienProjet}>
                            {c.projet_titre}
                          </Link>{" "}
                          »
                        </>
                      ) : (
                        `Objet : ${c.objet}`
                      )}
                    </p>
                  )}
                  <p className={`${styles.apercu} ${c.non_lus > 0 ? styles.apercuNonLu : ""}`}>
                    {c.dernier_de_moi && <span className={styles.vous}>Toi : </span>}
                    {c.dernier_corps}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : null}
      {adherent === true ? null : conversations.length > 0 && enAttente.length === 0 ? null : enAttente.length === 0 ? (
        <p className={formStyles.hint}>Aucun message pour l&apos;instant.</p>
      ) : (
        <>
          {/* Une seule fois en haut, plus sur chaque message (21/12, Sarah : un
              compte qui avait 26 messages avait 26 boutons). */}
          <div className={styles.verrouille}>
            <p className={styles.verrouilleTexte}>
              Un membre t&apos;a écrit. Ton adhésion doit être active pour lire ce message.
            </p>
            <Link href="/adhesion" className={styles.verrouilleBouton}>
              J&apos;active mon adhésion
            </Link>
          </div>
          <ul className={styles.liste}>
            {enAttente.map((m) => (
              <li key={m.id} className={styles.carte}>
                <div className={styles.entete}>
                  <span className={`${styles.projet} ${m.non_lu ? styles.apercuNonLu : ""}`}>
                    {m.non_lu && <span className={styles.pointNonLu} role="img" aria-label="non lu" />}
                    {m.project_title ? `À propos de « ${m.project_title} »` : m.objet ? `Objet : ${m.objet}` : "Un membre"}
                  </span>
                  <span className={styles.date}>{new Date(m.created_at).toLocaleDateString("fr-FR")}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </PageShell>
  );
}
