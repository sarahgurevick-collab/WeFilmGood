import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";

/**
 * Talents injoignables (20/12/2026, Sarah : « Oui pour la liste des 47 »).
 * La relance des talents d'équipe repris de WFG 1 (scripts/relancer-talents-
 * equipe.mjs) n'a pas pu être remise à une cinquantaine d'adresses : seul le
 * porteur du projet peut en donner une à jour. La liste est lue chez Brevo à
 * chaque ouverture (étiquette « relance-equipe-wfg1 ») : rien n'est gardé en
 * base, et une adresse finalement remise en sort toute seule.
 */

export const dynamic = "force-dynamic";

const ETIQUETTE = "relance-equipe-wfg1";

const RAISONS: Record<string, string> = {
  hardBounces: "Adresse qui n'existe plus",
  softBounces: "Refus passager (boîte pleine, domaine disparu…)",
  blocked: "Bloquée par Brevo",
  invalid: "Adresse invalide",
  error: "Erreur d'envoi",
  spam: "Signalé comme indésirable",
};

type Evenement = { email: string; event: string; subject?: string; reason?: string };

/** Les adresses de la relance jamais remises, avec la raison donnée par Brevo. */
async function injoignables(): Promise<Map<string, { raison: string; detail: string }> | null> {
  const cle = process.env.BREVO_API_KEY;
  if (!cle) return null;
  const tous: Evenement[] = [];
  for (let offset = 0; offset < 20000; offset += 2500) {
    const r = await fetch(
      `https://api.brevo.com/v3/smtp/statistics/events?tags=${ETIQUETTE}&limit=2500&offset=${offset}&sort=desc`,
      { headers: { "api-key": cle, Accept: "application/json" }, cache: "no-store" },
    );
    if (!r.ok) return null;
    const lot = ((await r.json()) as { events?: Evenement[] }).events ?? [];
    tous.push(...lot);
    if (lot.length < 2500) break;
  }
  const remis = new Set<string>();
  const rates = new Map<string, { raison: string; detail: string }>();
  for (const e of tous) {
    if (e.subject?.startsWith("[Essai]")) continue;
    const email = e.email.toLowerCase();
    if (e.event === "delivered") remis.add(email);
    else if (RAISONS[e.event] && !rates.has(email)) rates.set(email, { raison: RAISONS[e.event], detail: e.reason ?? "" });
  }
  for (const email of remis) rates.delete(email);
  return rates;
}

type Lien = {
  invited_email: string;
  profile_id: string | null;
  role: { label_fr: string } | null;
  project: { id: string; title: string; owner_id: string } | null;
};

export default async function TalentsInjoignablesPage() {
  const supabase = await createClient();
  const { data: estAdmin } = await supabase.rpc("is_admin");
  if (estAdmin !== true) redirect("/");

  const rates = await injoignables();
  const admin = createAdminClient();

  // Toutes les places d'équipe (plus de 1 000 lignes : deux pages).
  const liens: Lien[] = [];
  if (admin && rates && rates.size > 0) {
    for (let debut = 0; debut < 5000; debut += 1000) {
      const { data } = await admin
        .from("project_co_authors")
        .select("invited_email, profile_id, role:roles(label_fr), project:projects(id, title, owner_id)")
        .eq("status", "accepte")
        .order("id")
        .range(debut, debut + 999)
        .returns<Lien[]>();
      liens.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
  }
  const lignes = liens
    .filter((l) => l.project && rates?.has(l.invited_email.toLowerCase()))
    .sort((a, b) => a.project!.title.localeCompare(b.project!.title, "fr"));

  // Le nombre annoncé ne compte que les adresses qui tiennent encore une
  // place dans une équipe : une adresse corrigée ou retirée depuis l'envoi
  // reste dans l'historique de Brevo, mais n'a plus rien à faire ici.
  const nbAdresses = new Set(lignes.map((l) => l.invited_email.toLowerCase())).size;

  const porteurs = new Map<string, string>();
  if (admin && lignes.length > 0) {
    const { data } = await admin
      .from("profiles")
      .select("id, display_name, full_name")
      .in("id", [...new Set(lignes.map((l) => l.project!.owner_id))])
      .returns<{ id: string; display_name: string | null; full_name: string | null }[]>();
    for (const p of data ?? []) porteurs.set(p.id, p.display_name || p.full_name || "Sans nom");
  }

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Talents injoignables" theme="clair">
      {!rates ? (
        <p>Brevo ne répond pas pour l&apos;instant. Recharge la page dans un moment.</p>
      ) : (
        <>
          <p style={{ fontSize: 14, opacity: 0.8 }}>
            {nbAdresses} adresses de la relance des talents d&apos;équipe n&apos;ont pas reçu l&apos;email. Seul le
            porteur du projet peut donner une adresse à jour.
          </p>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Talent</th>
                <th>Projet</th>
                <th>Porteur</th>
                <th>Raison</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => {
                const r = rates.get(l.invited_email.toLowerCase())!;
                return (
                  <tr key={`${l.invited_email}-${l.project!.id}`}>
                    <td>
                      {l.profile_id ? (
                        <Link href={`/membres/${l.profile_id}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>
                          {l.invited_email}
                        </Link>
                      ) : (
                        l.invited_email
                      )}
                      {l.role && <div style={{ fontSize: 12, opacity: 0.75 }}>{l.role.label_fr}</div>}
                    </td>
                    <td>
                      <Link href={`/projet/${l.project!.id}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>
                        {l.project!.title}
                      </Link>
                    </td>
                    <td>
                      <Link href={`/membres/${l.project!.owner_id}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>
                        {porteurs.get(l.project!.owner_id) ?? "Sans nom"}
                      </Link>
                      <div>
                        <Link href={`/admin/membres/ecrire/${l.project!.owner_id}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, textDecoration: "underline" }}>
                          Écrire au porteur
                        </Link>
                      </div>
                    </td>
                    <td>
                      {r.raison}
                      {r.detail && <div style={{ fontSize: 12, opacity: 0.6 }}>{r.detail.slice(0, 120)}</div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </PageShell>
  );
}
