import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";

const LIMITE_JOUR = 10;
const LIMITE_SEMAINE = 50;
const jourDeParis = (d: Date) => d.toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });

/**
 * L'alerte du plafond d'ouvertures (01/01/2027, Sarah : « Oui pour l'alerte ») :
 * les membres qui ouvrent beaucoup de nouvelles fiches, ceux qui butent sur la
 * limite du jour et ceux qui demandent des fiches en plus. Un compte qui bute
 * plusieurs jours de suite ressemble à un pillage (0531).
 */
export default async function OuverturesAdminPage() {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");
  const admin = createAdminClient() ?? supabase;

  const maintenant = new Date();
  const depuis = new Date(maintenant.getTime() - 30 * 24 * 3600 * 1000);
  const [{ data: ouvertures }, { data: supplements }] = await Promise.all([
    admin
      .from("ouvertures_fiches")
      .select("profile_id, ouvert_le")
      .gte("ouvert_le", depuis.toISOString())
      .limit(50000)
      .returns<{ profile_id: string; ouvert_le: string }[]>(),
    admin
      .from("ouvertures_supplements")
      .select("profile_id, jour, nombre")
      .gte("jour", jourDeParis(depuis))
      .returns<{ profile_id: string; jour: string; nombre: number }[]>(),
  ]);

  const aujourdhui = jourDeParis(maintenant);
  // Le lundi de la semaine en cours, heure de Paris.
  const midi = new Date(`${aujourdhui}T12:00:00Z`);
  const lundi = jourDeParis(new Date(midi.getTime() - ((midi.getUTCDay() + 6) % 7) * 24 * 3600 * 1000));

  type Ligne = { jours: Map<string, number>; total: number; demandes: number };
  const parMembre = new Map<string, Ligne>();
  const ligneDe = (id: string) => {
    let l = parMembre.get(id);
    if (!l) parMembre.set(id, (l = { jours: new Map(), total: 0, demandes: 0 }));
    return l;
  };
  for (const o of ouvertures ?? []) {
    const l = ligneDe(o.profile_id);
    const j = jourDeParis(new Date(o.ouvert_le));
    l.jours.set(j, (l.jours.get(j) ?? 0) + 1);
    l.total += 1;
  }
  for (const s of supplements ?? []) ligneDe(s.profile_id).demandes += Math.round(s.nombre / 10);

  const lignes = [...parMembre.entries()]
    .map(([id, l]) => ({
      id,
      jour: l.jours.get(aujourdhui) ?? 0,
      semaine: [...l.jours.entries()].filter(([j]) => j >= lundi).reduce((n, [, k]) => n + k, 0),
      total: l.total,
      joursAuPlafond: [...l.jours.values()].filter((k) => k >= LIMITE_JOUR).length,
      demandes: l.demandes,
    }))
    .sort((a, b) => b.joursAuPlafond - a.joursAuPlafond || b.demandes - a.demandes || b.total - a.total)
    .slice(0, 150);

  const { data: profils } = lignes.length
    ? await admin
        .from("profiles")
        .select("id, full_name, category")
        .in("id", lignes.map((l) => l.id))
        .returns<{ id: string; full_name: string | null; category: string | null }[]>()
    : { data: [] };
  const profil = new Map((profils ?? []).map((p) => [p.id, p]));

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Ouvertures de fiches" theme="clair">
      <p className={formStyles.hint}>
        Les nouvelles fiches ouvertes par chaque membre depuis 30 jours. La limite est de {LIMITE_JOUR} par jour et de{" "}
        {LIMITE_SEMAINE} par semaine. En tête : ceux qui ont atteint la limite du jour le plus souvent.
      </p>
      {lignes.length === 0 ? (
        <p className={formStyles.hint}>Aucune fiche comptée pour l&apos;instant.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Membre</th>
              <th>Profil</th>
              <th>Aujourd&apos;hui</th>
              <th>Cette semaine</th>
              <th>30 jours</th>
              <th>Jours à la limite</th>
              <th>Demandes de 10 en plus</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.id} style={l.joursAuPlafond >= 3 || l.semaine >= LIMITE_SEMAINE ? { background: "rgba(218, 44, 37, 0.1)" } : undefined}>
                <td>
                  <Link href={`/membres/${l.id}`}>{profil.get(l.id)?.full_name ?? "Sans nom"}</Link>
                </td>
                <td>{profil.get(l.id)?.category ?? ""}</td>
                <td>{l.jour}</td>
                <td>{l.semaine}</td>
                <td>{l.total}</td>
                <td>{l.joursAuPlafond}</td>
                <td>{l.demandes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </PageShell>
  );
}
