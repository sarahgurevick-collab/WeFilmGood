import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { createClient } from "@/lib/supabase/server";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";
import NoterInvite from "./NoterInvite";

/**
 * Les producteurs exécutifs de l'annuaire Film France (02/01/2027, Sarah :
 * « J'aimerai inviter ces producteurs pour notre sélection de projets pour
 * Clermont »). Elle a enregistré elle-même les pages de l'annuaire. Aucun
 * profil n'est créé et rien n'est envoyé d'ici : la liste sert à les
 * contacter, et le bouton à noter qui l'a été. Liste : 0534.
 */

type Ligne = {
  id: string;
  societe: string | null;
  prenom: string | null;
  nom: string | null;
  ville_pays: string | null;
  email: string;
  autres_adresses: string[];
  telephone: string | null;
  site: string | null;
  objet: string | null;
  invite_le: string | null;
  profile_id: string | null;
};

const petit = { fontSize: 12, opacity: 0.75 } as const;

export default async function ProducteursFilmFrancePage() {
  const supabase = await createClient();
  const { data: admin } = await supabase.rpc("is_admin");
  if (admin !== true) redirect("/");

  const { data } = await supabase.rpc("producteurs_film_france_liste");
  const lignes = (data ?? []) as Ligne[];

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Producteurs Film France" theme="clair">
      {lignes.length === 0 ? (
        <p className={formStyles.hint}>Aucun producteur dans la liste.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Société</th>
              <th>Contact</th>
              <th>Films accueillis en France</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.id}>
                <td>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{l.societe}</div>
                  {l.ville_pays && <div style={petit}>{l.ville_pays}</div>}
                  {l.site && (
                    <a href={l.site} target="_blank" rel="noopener noreferrer" style={{ ...petit, textDecoration: "underline" }}>
                      Site
                    </a>
                  )}
                </td>
                <td style={{ fontSize: 13 }}>
                  <div>{[l.prenom, l.nom].filter(Boolean).join(" ")}</div>
                  {[l.email, ...l.autres_adresses].map((adresse) => (
                    <div key={adresse}>
                      <a href={`mailto:${adresse}`} style={{ textDecoration: "underline" }}>
                        {adresse}
                      </a>
                    </div>
                  ))}
                  {l.telephone && <div style={petit}>{l.telephone}</div>}
                  {l.profile_id && (
                    <Link
                      href={`/membres/${l.profile_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ ...petit, textDecoration: "underline" }}
                    >
                      Déjà inscrit
                    </Link>
                  )}
                </td>
                <td style={{ fontSize: 13 }}>{(l.objet ?? "").replace(/^Films accueillis en France : /, "")}</td>
                <td>
                  <NoterInvite id={l.id} inviteInitial={l.invite_le !== null} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </PageShell>
  );
}
