import { notFound, redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import { COLONNES_LIEU, habillerLieux } from "@/lib/lieux";
import { createClient } from "@/lib/supabase/server";
import { retirerLieu } from "../actions";
import styles from "../lieux.module.css";

/** La fiche d'un lieu (01/01/2027, Sarah : « Une page WeFilmGood »), lue entre membres. */
export default async function FicheLieu({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/connexion?next=/lieux/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ data: ligne }, { data: admin }] = await Promise.all([
    supabase.from("lieux").select(COLONNES_LIEU).eq("id", id).maybeSingle(),
    supabase.rpc("is_admin"),
  ]);
  if (!ligne) notFound();
  const [lieu] = await habillerLieux(supabase, [ligne as Parameters<typeof habillerLieux>[1][number]]);

  return (
    <PageShell connecte title={lieu.nom}>
      <div className={styles.fiche}>
        <div className={styles.photo}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {lieu.photo && <img src={lieu.photo} alt="" />}
          <span className={styles.badge} data-origine={lieu.origine}>
            {lieu.badge}
          </span>
        </div>
        <p>
          <strong>{lieu.ville}</strong>
          {lieu.proposePar ? ` · proposé par ${lieu.proposePar}` : ""}
        </p>
        {lieu.description && <p>{lieu.description}</p>}
        <div className={styles.actions}>
          {lieu.siteWeb && (
            <a href={lieu.siteWeb} target="_blank" rel="noopener noreferrer" className={styles.boutonDiscret}>
              Voir le site du lieu
            </a>
          )}
          {(lieu.ownerId === user.id || admin === true) && (
            <form action={retirerLieu}>
              <input type="hidden" name="lieu" value={lieu.id} />
              <button type="submit" className={styles.boutonDiscret}>
                Retirer ce lieu
              </button>
            </form>
          )}
        </div>
      </div>
    </PageShell>
  );
}
