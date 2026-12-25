import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { INFORMATIONS_PAR_DEFAUT } from "@/lib/assistant/connaissances";
import { createClient } from "@/lib/supabase/server";
import NavAdmin from "../NavAdmin";
import { enregistrerConnaissances, revenirVersionPrecedente } from "./actions";
import adminStyles from "../admin.module.css";
import styles from "./tchat.module.css";

type Echange = {
  id: number;
  created_at: string;
  visiteur: boolean;
  question: string;
  reponse: string;
  profil: { id: string; display_name: string | null; full_name: string | null } | null;
};

const jourEtHeure = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * Le tchat vu de l'administration. En tête, les questions posées à Mira et
 * ses réponses, les plus récentes en haut (25/12/2026, Sarah : « ce qui
 * m'intéresse c'est de lire les questions posées et ce que Mira répond ») ;
 * elles sont gardées depuis ce jour-là seulement. En dessous, replié parce
 * qu'elle ne s'en sert pas, ce que sait le tchat : l'administration écrit elle-même les
 * informations sur le site que le tchat utilise pour répondre. Les règles
 * de conduite (ne pas inventer, pas d'avis sur les projets…) restent
 * dans le code et ne se modifient pas ici.
 */
export default async function TchatAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ enregistre?: string; retour?: string; erreur?: string }>;
}) {
  const { enregistre, retour, erreur } = await searchParams;
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");

  const { data: ligne } = await supabase
    .from("assistant_connaissances")
    .select("texte, texte_precedent, modifie_le, profil:profiles(full_name)")
    .eq("id", 1)
    .maybeSingle<{
      texte: string;
      texte_precedent: string | null;
      modifie_le: string;
      profil: { full_name: string | null } | null;
    }>();

  const { data: echanges } = await supabase
    .from("assistant_echanges")
    .select("id, created_at, visiteur, question, reponse, profil:profiles(id, display_name, full_name)")
    .order("created_at", { ascending: false })
    .limit(500)
    .returns<Echange[]>();

  // Les conversations que les membres ont transmises à l'équipe (25/12,
  // Sarah : des membres se plaignent que leur message n'arrive pas). Elles
  // partaient bien, mais seulement par email vers l'adresse d'envoi du
  // site : les voici aussi ici, pour qu'aucune ne reste sans réponse.
  const { data: transmis } = await supabase
    .from("contact_messages")
    .select("id, created_at, nom, email, message")
    .order("created_at", { ascending: false })
    .limit(300)
    .returns<{ id: string; created_at: string; nom: string | null; email: string; message: string }[]>();

  // Tout ce qu'un même auteur a envoyé est rassemblé (25/12, Sarah : « de
  // rassembler les échanges d'un même auteur serait utile »), la personne la
  // plus récente en haut, ses messages dans l'ordre où elle les a écrits.
  // Un envoi repris en entier dans un envoi suivant (le membre a cliqué deux
  // fois sur « Transmettre à l'équipe ») n'est pas répété.
  const parAdresse = new Map<string, { email: string; nom: string | null; messages: NonNullable<typeof transmis> }>();
  for (const m of [...(transmis ?? [])].reverse()) {
    const cle = m.email.trim().toLowerCase();
    const p = parAdresse.get(cle) ?? { email: m.email, nom: m.nom, messages: [] };
    p.nom = m.nom ?? p.nom;
    p.messages.push(m);
    parAdresse.set(cle, p);
  }
  const personnes = [...parAdresse.values()]
    .map((p) => ({
      ...p,
      messages: p.messages.filter(
        (m, i) => !p.messages.slice(i + 1).some((suivant) => suivant.message.startsWith(m.message)),
      ),
    }))
    .sort((a, b) =>
      b.messages[b.messages.length - 1].created_at.localeCompare(a.messages[a.messages.length - 1].created_at),
    );

  // Pareil pour les questions posées à Mira : un bloc par membre. Les
  // visiteurs sans compte ne se reconnaissent pas entre eux : une ligne chacun.
  const parAuteur = new Map<string, Echange[]>();
  for (const e of [...(echanges ?? [])].reverse()) {
    const cle = e.profil?.id ?? `seul-${e.id}`;
    parAuteur.set(cle, [...(parAuteur.get(cle) ?? []), e]);
  }
  const auteurs = [...parAuteur.values()].sort((a, b) =>
    b[b.length - 1].created_at.localeCompare(a[a.length - 1].created_at),
  );

  const texte = ligne?.texte ?? INFORMATIONS_PAR_DEFAUT;
  const date = ligne
    ? new Date(ligne.modifie_le).toLocaleString("fr-FR", {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "Europe/Paris",
      })
    : null;

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Tchat" theme="clair">
      <h2 style={{ fontSize: 15, margin: "0 0 4px", textTransform: "none", letterSpacing: "normal" }}>
        Transmis à l&apos;équipe
      </h2>
      <table className={adminStyles.table} style={{ marginBottom: 48 }}>
        <tbody>
          {personnes.map((p) => (
            <tr key={p.email}>
              <td style={{ width: "22%" }}>
                {jourEtHeure.format(new Date(p.messages[p.messages.length - 1].created_at))}
                <div style={{ fontSize: 11 }}>
                  {p.nom && <div>{p.nom}</div>}
                  <a href={`mailto:${p.email}`} style={{ textDecoration: "underline" }}>
                    {p.email}
                  </a>
                </div>
              </td>
              <td style={{ fontSize: 13 }}>
                {p.messages.map((m, i) => (
                  <div
                    key={m.id}
                    style={{
                      whiteSpace: "pre-wrap",
                      ...(i > 0 ? { marginTop: 14, paddingTop: 14, borderTop: "1px dashed var(--bordure-douce)" } : {}),
                    }}
                  >
                    {p.messages.length > 1 && (
                      <div style={{ fontSize: 11, opacity: 0.7 }}>{jourEtHeure.format(new Date(m.created_at))}</div>
                    )}
                    {m.message}
                  </div>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <table className={adminStyles.table}>
        <thead>
          <tr>
            <th style={{ width: "16%" }}>Date</th>
            <th style={{ width: "32%" }}>Question</th>
            <th>Réponse de Mira</th>
          </tr>
        </thead>
        <tbody>
          {auteurs.flatMap((groupe) =>
            groupe.map((e, i) => (
              <tr key={e.id}>
                {i === 0 && (
                  <td rowSpan={groupe.length}>
                    {jourEtHeure.format(new Date(groupe[groupe.length - 1].created_at))}
                    <div style={{ fontSize: 11, opacity: 0.7 }}>
                      {e.profil ? (
                        <Link href={`/membres/${e.profil.id}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>
                          {e.profil.display_name || e.profil.full_name || "Sans nom"}
                        </Link>
                      ) : e.visiteur ? (
                        "Visiteur"
                      ) : (
                        "Membre"
                      )}
                    </div>
                  </td>
                )}
                <td style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>{e.question}</td>
                <td style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>{e.reponse || "—"}</td>
              </tr>
            )),
          )}
        </tbody>
      </table>

      <details style={{ marginTop: 48 }} open={!!(enregistre || retour || erreur)}>
        <summary style={{ cursor: "pointer", fontSize: 14 }}>Ce que sait le tchat</summary>
      <p className={formStyles.hint}>
        Le tchat répond aux questions des visiteurs et des membres à partir de ce texte, et de
        rien d&apos;autre. Écris simplement, comme tu l&apos;expliquerais à quelqu&apos;un :
        une information par ligne, regroupées par thème. Ce que le tchat ne trouve pas ici, il
        répond qu&apos;il ne sait pas et propose de transmettre à l&apos;équipe.
      </p>
      <p className={formStyles.hint}>
        Il n&apos;est pas utile d&apos;écrire ici comment il doit se comporter (ne pas inventer,
        ne pas donner d&apos;avis sur les projets, renvoyer vers un script doctor…) : ces règles
        sont déjà en place.
      </p>

      {enregistre && <p className={styles.ok}>Enregistré. Le tchat en tient compte dès maintenant.</p>}
      {retour && <p className={styles.ok}>Version précédente rétablie.</p>}
      {erreur && <p className={formStyles.error}>{erreur}</p>}

      <form action={enregistrerConnaissances} className={formStyles.form} style={{ marginTop: 20 }}>
        <textarea name="texte" defaultValue={texte} rows={32} className={styles.texte} required />
        <div className={styles.pied}>
          <button type="submit" className={formStyles.submit}>
            Enregistrer
          </button>
          {date && (
            <span className={formStyles.hint}>
              Dernière modification le {date}
              {ligne?.profil?.full_name ? ` par ${ligne.profil.full_name}` : ""}.
            </span>
          )}
        </div>
      </form>

      {ligne?.texte_precedent && (
        <form action={revenirVersionPrecedente} style={{ marginTop: 16 }}>
          <button type="submit" className={styles.lien}>
            Revenir à la version précédente
          </button>
        </form>
      )}
      </details>
    </PageShell>
  );
}
