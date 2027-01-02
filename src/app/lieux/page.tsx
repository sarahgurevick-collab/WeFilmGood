import ChampVille from "./ChampVille";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { COLONNES_LIEU, habillerLieux } from "@/lib/lieux";
import { createClient } from "@/lib/supabase/server";
import CarteLieu from "./CarteLieu";
import { deposerLieu, proposerLieu } from "./actions";
import styles from "./lieux.module.css";

export const metadata: Metadata = { title: "Décors & lieux — WeFilmGood" };

const ERREURS: Record<string, string> = {
  champs: "Il manque le nom du lieu ou sa ville.",
  ville: "Choisis la ville dans la liste qui s'ouvre sous le champ.",
  photo: "Cette photo n'a pas pu être déposée. Essaie en JPEG ou en PNG.",
  depot: "Le lieu n'a pas pu être enregistré.",
};

/**
 * Les lieux de tournage (01/01/2027, Sarah : « Chacun dépose »). Sans
 * projet : mes lieux et le dépôt. Avec `?projet=` : le déposant propose un
 * de ses lieux au projet ; l'auteur du projet, lui, pioche dans toute la
 * galerie (validé d'office).
 */
export default async function LieuxPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/lieux");

  const idProjet = /^[0-9a-f-]{36}$/i.test(params.projet ?? "") ? params.projet! : null;
  const [{ data: projet }, { data: admin }] = await Promise.all([
    idProjet
      ? supabase.from("projects").select("id, title, owner_id").eq("id", idProjet).maybeSingle<{ id: string; title: string; owner_id: string }>()
      : Promise.resolve({ data: null }),
    supabase.rpc("is_admin"),
  ]);
  const auteur = Boolean(projet && projet.owner_id === user.id);

  const requete = supabase.from("lieux").select(COLONNES_LIEU).order("created_at", { ascending: false }).limit(300);
  const { data: lignes } = await (auteur ? requete : requete.eq("owner_id", user.id));
  const lieux = await habillerLieux(supabase, (lignes ?? []) as Parameters<typeof habillerLieux>[1]);

  const { data: deja } = projet
    ? await supabase
        .from("lieu_propositions")
        .select("lieu_id, statut")
        .eq("project_id", projet.id)
        .returns<{ lieu_id: string; statut: string }[]>()
    : { data: null };
  const etat = new Map((deja ?? []).map((d) => [d.lieu_id, d.statut]));

  return (
    <PageShell connecte theme="clair" barreSombre title="Décors & lieux">
      {projet && (
        <p className={styles.intro}>
          {auteur ? (
            <>
              Choisis dans la galerie les lieux que tu veux montrer sur la fiche de <strong>{projet.title}</strong>.
            </>
          ) : (
            <>
              Propose un de tes lieux pour <strong>{projet.title}</strong>. L&apos;auteur le verra et décidera de
              l&apos;afficher sur sa fiche.
            </>
          )}{" "}
          <Link href={auteur ? `/mes-projets?projet=${projet.id}` : `/projet/${projet.id}`}>Revenir au projet</Link>
        </p>
      )}
      {params.depose && <p className={styles.message}>✓ Ton lieu est déposé.</p>}
      {params.propose && <p className={styles.message}>✓ {auteur ? "Le lieu est sur ta fiche." : "Ton lieu est proposé à l'auteur."}</p>}
      {params.erreur && <p className={`${styles.message} ${styles.erreur}`}>{ERREURS[params.erreur] ?? ERREURS.depot}</p>}

      <h2 className={styles.titre}>{auteur ? "La galerie" : "Mes lieux"}</h2>
      {lieux.length === 0 ? (
        <p className={styles.vide}>{auteur ? "Aucun lieu dans la galerie pour l'instant." : "Tu n'as pas encore déposé de lieu."}</p>
      ) : (
        <ul className={styles.grille}>
          {lieux.map((l) => {
            const s = etat.get(l.id);
            return (
              <CarteLieu key={l.id} lieu={l}>
                {projet &&
                  (s === "valide" ? (
                    <p className={styles.etat}>✓ {auteur ? "Sur ta fiche" : "Validé par l'auteur"}</p>
                  ) : s && !auteur ? (
                    <p className={styles.etat}>Proposé</p>
                  ) : (
                    <form action={proposerLieu}>
                      <input type="hidden" name="lieu" value={l.id} />
                      <input type="hidden" name="projet" value={projet.id} />
                      <button type="submit" className={styles.bouton}>
                        {auteur ? "Ajouter à ma carte" : "Proposer ce lieu"}
                      </button>
                    </form>
                  ))}
              </CarteLieu>
            );
          })}
        </ul>
      )}

      <h2 className={styles.titre}>Déposer un lieu</h2>
      <form action={deposerLieu} className={`${formStyles.form} ${styles.formulaire}`}>
        {projet && <input type="hidden" name="projet" value={projet.id} />}
        <label className={formStyles.field}>
          <span>Nom du lieu</span>
          <input type="text" name="nom" required minLength={2} maxLength={120} />
        </label>
        <label className={formStyles.field}>
          <span>Ville</span>
          <ChampVille />
        </label>
        <label className={formStyles.field}>
          <span>Quelques mots sur le lieu</span>
          <textarea name="description" rows={3} maxLength={600} />
        </label>
        <label className={formStyles.field}>
          <span>Une photo</span>
          <input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/avif" />
        </label>
        <label className={formStyles.field}>
          <span>Site web (facultatif)</span>
          <input type="text" name="site_web" maxLength={300} />
        </label>
        {admin === true && (
          <>
            <label className={formStyles.field}>
              <span>Admin : déposé pour</span>
              <select name="origine" defaultValue="membre">
                <option value="membre">Moi</option>
                <option value="partenaire">Un partenaire privé</option>
                <option value="region">Une Région</option>
              </select>
            </label>
            <label className={formStyles.field}>
              <span>Admin : nom du partenaire ou de la Région</span>
              <input type="text" name="propose_par" maxLength={120} />
            </label>
          </>
        )}
        <button type="submit" className={styles.bouton}>
          Déposer ce lieu
        </button>
      </form>
    </PageShell>
  );
}
