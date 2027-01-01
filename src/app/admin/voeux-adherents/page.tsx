import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import { createClient } from "@/lib/supabase/server";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";

/**
 * Le suivi de l'email de vœux aux anciens adhérents de la Maison des
 * Scénaristes (01/01/2027, Sarah : « ajoute le suivi de cet email dans
 * l'administration »). L'email (scripts/voeux-adherents-maison.mjs) est parti
 * aux profils créés depuis les anciennes boîtes de la Maison. Son état est lu
 * chez Brevo à chaque ouverture, par l'étiquette de l'envoi : rien n'est gardé
 * en base. La liste (0527) dit aussi ce que chacun a rempli depuis.
 */

export const dynamic = "force-dynamic";

const ETIQUETTE = "voeux-adherents-maison";

type Ligne = {
  profile_id: string;
  nom: string | null;
  email: string | null;
  annee: number | null;
  categorie: string | null;
  bio: boolean;
  photo: boolean;
  lieu: boolean;
  venu_le: string | null;
};

// Du plus parlant au moins parlant : le premier état trouvé est celui de la ligne.
const ETATS: { cle: string; evenements: string[]; titre: string }[] = [
  { cle: "morte", evenements: ["hardBounces", "invalid"], titre: "Adresse qui n’existe plus" },
  { cle: "bloquee", evenements: ["blocked", "spam", "error"], titre: "Adresse bloquée" },
  { cle: "clic", evenements: ["clicks"], titre: "Ouvert, bouton cliqué" },
  { cle: "ouvert", evenements: ["opened", "loadedByProxy"], titre: "Ouvert" },
  { cle: "arrive", evenements: ["delivered"], titre: "Arrivé, pas ouvert" },
  { cle: "refuse", evenements: ["softBounces", "deferred"], titre: "Refusé (boîte pleine, domaine disparu…)" },
  { cle: "parti", evenements: ["requests"], titre: "Parti, pas encore de nouvelle" },
];
const SANS = { cle: "sans", titre: "Pas d’email envoyé" };
// L'ordre des groupes à l'écran : ce qui demande un geste d'abord.
const ORDRE = ["clic", "ouvert", "arrive", "morte", "refuse", "bloquee", "parti", "sans"];

/** Pour chaque adresse, ce que Brevo sait de l'email ; null si Brevo ne répond pas. */
async function etatsDesEmails(): Promise<Map<string, Set<string>> | null> {
  const cle = process.env.BREVO_API_KEY;
  if (!cle) return null;
  const parAdresse = new Map<string, Set<string>>();
  for (let offset = 0; offset < 50000; offset += 5000) {
    const r = await fetch(
      `https://api.brevo.com/v3/smtp/statistics/events?tags=${ETIQUETTE}&limit=5000&offset=${offset}&sort=desc`,
      { headers: { "api-key": cle, Accept: "application/json" }, cache: "no-store" },
    ).catch(() => null);
    if (!r || !r.ok) return null;
    const lot = ((await r.json()) as { events?: { email: string; event: string; subject?: string }[] }).events ?? [];
    for (const e of lot) {
      if (e.subject?.startsWith("[Essai]")) continue;
      const email = e.email.toLowerCase();
      if (!parAdresse.has(email)) parAdresse.set(email, new Set());
      parAdresse.get(email)!.add(e.event);
    }
    if (lot.length < 5000) break;
  }
  return parAdresse;
}

export default async function VoeuxAdherentsPage() {
  const supabase = await createClient();
  const { data: admin } = await supabase.rpc("is_admin");
  if (admin !== true) redirect("/");

  const [{ data, error }, emails] = await Promise.all([supabase.rpc("adherents_maison_suivi"), etatsDesEmails()]);
  if (error) console.error("Vœux aux adhérents : la liste a échoué", error.message);
  const lignes = (data ?? []) as Ligne[];

  const etatDe = (l: Ligne) => {
    const vus = l.email ? emails?.get(l.email.toLowerCase()) : undefined;
    if (!vus) return SANS;
    return ETATS.find((e) => e.evenements.some((x) => vus.has(x))) ?? ETATS[ETATS.length - 1];
  };
  const groupes = ORDRE.map((cle) => ({
    titre: cle === "sans" ? SANS.titre : ETATS.find((e) => e.cle === cle)!.titre,
    lignes: lignes.filter((l) => etatDe(l).cle === cle),
  }));
  const ecrits = lignes.filter((l) => etatDe(l).cle !== "sans");
  const venus = ecrits.filter((l) => l.venu_le && l.venu_le >= "2027-01-01").length;

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Email de vœux aux adhérents de la Maison" theme="clair">
      {error && (
        <p role="alert" style={{ color: "#DA2C25", fontWeight: 600, marginBottom: 24 }}>
          La liste n’a pas pu être chargée. Recharge la page.
        </p>
      )}
      {!emails && (
        <p role="alert" style={{ color: "#DA2C25", fontWeight: 600, marginBottom: 24 }}>
          Le suivi des emails ne répond pas. Recharge la page.
        </p>
      )}
      <p style={{ marginBottom: 24 }}>
        {ecrits.length} emails partis · {venus} personnes venues sur le site depuis
      </p>
      {groupes.map((g) => (
        <details key={g.titre} style={{ marginBottom: 32 }}>
          <summary style={{ fontSize: 18, fontWeight: 700, margin: "0 0 12px", cursor: "pointer" }}>
            {g.titre} ({g.lignes.length})
          </summary>
          {g.lignes.length > 0 && (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Adhésion</th>
                  <th>Profil</th>
                  <th>Venu sur le site</th>
                </tr>
              </thead>
              <tbody>
                {g.lignes.map((l) => (
                  <tr key={l.profile_id}>
                    <td>
                      <Link
                        href={`/membres/${l.profile_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontSize: 14, textDecoration: "underline" }}
                      >
                        {(l.nom ?? "").trim() || "Sans nom"}
                      </Link>
                      {l.email && <div style={{ fontSize: 12, opacity: 0.75 }}>{l.email}</div>}
                    </td>
                    <td style={{ fontSize: 13 }}>{l.annee ?? ""}</td>
                    <td style={{ fontSize: 13, whiteSpace: "nowrap" }}>
                      Bio : {l.bio ? "oui" : "non"} · Photo : {l.photo ? "oui" : "non"} · Ville et pays : {l.lieu ? "oui" : "non"}
                    </td>
                    <td style={{ fontSize: 13, whiteSpace: "nowrap" }}>
                      {l.venu_le ? new Date(l.venu_le).toLocaleDateString("fr-FR") : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </details>
      ))}
    </PageShell>
  );
}
