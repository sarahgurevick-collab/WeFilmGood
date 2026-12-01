import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { photoNette } from "@/lib/photo";
import NavAdmin from "../NavAdmin";
import styles from "../portraits/portraits.module.css";
import { refuserTemoignage, validerTemoignage } from "./actions";

type Onglet = "a_valider" | "valide" | "refuse";
type Ligne = {
  profile_id: string;
  texte: string;
  statut: Onglet;
  propose_le: string;
  profiles: {
    full_name: string | null;
    avatar_url: string | null;
    testimonial: string | null;
    testimonial_is_public: boolean;
  } | null;
};

/**
 * Les témoignages proposés par les membres depuis l'onglet « Témoignages »
 * (01/12/2026). Sarah peut corriger le texte avant de valider. Rien n'est
 * visible sur le site avant « Valider » ; un témoignage validé remplace
 * celui que le membre avait déjà.
 */
export default async function TemoignagesAdminPage({ searchParams }: { searchParams: Promise<{ statut?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: admin } = await supabase.rpc("is_admin");
  if (admin !== true) redirect("/");
  const a = createAdminClient();
  if (!a) redirect("/admin");

  const onglet: Onglet = sp.statut === "valide" || sp.statut === "refuse" ? sp.statut : "a_valider";
  const compter = async (s: Onglet) =>
    (await a.from("temoignages_proposes").select("*", { count: "exact", head: true }).eq("statut", s)).count ?? 0;
  const [nAValider, nValides, nRefuses, { data }] = await Promise.all([
    compter("a_valider"),
    compter("valide"),
    compter("refuse"),
    a
      .from("temoignages_proposes")
      .select("profile_id, texte, statut, propose_le, profiles(full_name, avatar_url, testimonial, testimonial_is_public)")
      .eq("statut", onglet)
      .order("propose_le", { ascending: onglet === "a_valider" })
      .limit(200)
      .returns<Ligne[]>(),
  ]);
  const lignes = data ?? [];

  const onglets: [Onglet, string, number][] = [
    ["a_valider", "À valider", nAValider],
    ["valide", "Validés", nValides],
    ["refuse", "Refusés", nRefuses],
  ];

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Témoignages" theme="clair">
      <div className={styles.onglets}>
        {onglets.map(([cle, libelle, n]) => (
          <Link key={cle} href={`/admin/temoignages?statut=${cle}`} className={onglet === cle ? styles.ongletActif : styles.onglet}>
            {libelle} ({n})
          </Link>
        ))}
      </div>

      {lignes.length === 0 ? (
        <p className={formStyles.hint}>Rien ici pour l&apos;instant.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: "20px 0", display: "grid", gap: 18, maxWidth: 760 }}>
          {lignes.map((l) => {
            const ancien =
              l.profiles?.testimonial_is_public && l.profiles.testimonial?.trim() ? l.profiles.testimonial.trim() : null;
            const photo = photoNette(l.profiles?.avatar_url ?? null);
            return (
              <li key={l.profile_id} className={styles.carte}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  {photo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt="" style={{ width: 56, height: 56, borderRadius: "50%", objectFit: "cover" }} />
                  )}
                  <div>
                    <h2 className={styles.nom}>
                      <Link href={`/membres/${l.profile_id}`} target="_blank" rel="noopener noreferrer">
                        {l.profiles?.full_name || "Membre sans nom"}
                      </Link>
                    </h2>
                    <p className={styles.lot}>
                      Proposé le {new Date(l.propose_le).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}
                      {!photo && " · sans photo"}
                    </p>
                  </div>
                </div>

                {onglet === "a_valider" ? (
                  <>
                    {ancien && (
                      <p className={styles.note} style={{ whiteSpace: "pre-wrap" }}>
                        <strong>Remplacera son témoignage en ligne :</strong> {ancien}
                      </p>
                    )}
                    <form action={validerTemoignage} className={formStyles.form}>
                      <input type="hidden" name="profile_id" value={l.profile_id} />
                      <label className={formStyles.field}>
                        <span>Témoignage (vous pouvez le corriger avant de valider)</span>
                        <textarea name="texte" rows={7} maxLength={2000} required defaultValue={l.texte} />
                      </label>
                      <div className={styles.actions}>
                        <button type="submit" className={styles.valider}>
                          Valider
                        </button>
                        <button type="submit" formAction={refuserTemoignage} formNoValidate className={styles.retirer}>
                          Refuser
                        </button>
                      </div>
                    </form>
                  </>
                ) : (
                  <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{l.texte}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </PageShell>
  );
}
