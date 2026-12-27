import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import { createClient } from "@/lib/supabase/server";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";
import NoteRefusee from "./NoteRefusee";

/**
 * Suivi (25/12/2026, Sarah : « j'ai besoin d'un état des lieux permanent qui
 * me donne des informations sur l'utilisation de WFG2 »). Maquette montrée
 * dans la conversation et acceptée telle quelle (« Oui, code-la ») :
 * compteurs de fréquentation, nouvelles personnes connectées (toutes depuis
 * l'ouverture, les plus récentes en haut ; elles restent là après leur validation), adresses refusées par Brevo avec une note et la
 * case « retrouvé », activité de la semaine, membres venus une fois.
 *
 * Les connexions viennent du journal que la base tient depuis l'ouverture
 * (fonction suivi_admin, 0501) ; les adresses refusées sont lues chez Brevo
 * à chaque ouverture : une adresse corrigée sur le site sort de la liste
 * toute seule.
 */

export const dynamic = "force-dynamic";

type Contact = { email: string; reason?: { code?: string } };

/** Les adresses que Brevo n'essaie plus de joindre parce qu'elles n'existent plus. */
async function adressesRefusees(): Promise<string[] | null> {
  const cle = process.env.BREVO_API_KEY;
  if (!cle) return null;
  const adresses: string[] = [];
  for (let offset = 0; offset < 20000; offset += 100) {
    const r = await fetch(`https://api.brevo.com/v3/smtp/blockedContacts?limit=100&offset=${offset}`, {
      headers: { "api-key": cle, Accept: "application/json" },
      cache: "no-store",
    });
    if (!r.ok) return null;
    const lot = ((await r.json()) as { contacts?: Contact[] }).contacts ?? [];
    for (const c of lot) if (c.reason?.code === "hardBounce") adresses.push(c.email.toLowerCase());
    if (lot.length < 100) break;
  }
  return adresses;
}

type Personne = { id: string; nom: string; metier: string | null };
type Suivi = {
  compteurs: { aujourdhui: number; sept: number; trente: number; deja: number; jamais: number };
  nouvelles: (Personne & { wfg1: boolean; premiere: string })[];
  nouvelles_30: number;
  refusees: (Personne & { email: string; projets: number; note: string | null; retrouve_le: string | null })[];
  semaine: { fiches: number; profils: number; adhesions: number; lectures: number; messages: number };
  pas_revenus_total: number;
  pas_revenus: (Personne & { derniere: string; jours_depuis: number })[];
};

const nombre = (n: number) => n.toLocaleString("fr-FR");

const jourEtHeure = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const lienMembre = (p: Personne) => (
  <Link href={`/membres/${p.id}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>
    {p.nom}
  </Link>
);

const titreBloc = { fontSize: 15, margin: "36px 0 4px", textTransform: "none", letterSpacing: "normal" } as const;
const precision = { fontSize: 12, opacity: 0.7, margin: 0 } as const;

export default async function SuiviPage() {
  const supabase = await createClient();
  const { data: estAdmin } = await supabase.rpc("is_admin");
  if (estAdmin !== true) redirect("/");

  const refusees = await adressesRefusees();
  const { data } = await supabase.rpc("suivi_admin", { p_refusees: refusees ?? [] });
  const s = data as Suivi | null;

  if (!s) {
    return (
      <PageShell nav="admin" avantTitre={<NavAdmin />} title="Suivi" theme="clair">
        <p>Le suivi ne répond pas pour l&apos;instant. Recharge la page dans un moment.</p>
      </PageShell>
    );
  }

  const compteurs: [string, number][] = [
    ["Aujourd'hui", s.compteurs.aujourdhui],
    ["7 jours", s.compteurs.sept],
    ["30 jours", s.compteurs.trente],
    ["Déjà venus", s.compteurs.deja],
    ["Jamais venus", s.compteurs.jamais],
  ];
  const semaine: [string, number][] = [
    ["Fiches projet créées", s.semaine.fiches],
    ["Profils modifiés", s.semaine.profils],
    ["Adhésions payées", s.semaine.adhesions],
    ["Lectures commandées", s.semaine.lectures],
    ["Messages envoyés", s.semaine.messages],
  ];
  const aRetrouver = s.refusees.filter((r) => !r.retrouve_le).length;
  // La part des nouveaux face aux revenants de WFG 1, parmi les personnes
  // connectées (27/12, Sarah) : depuis l'ouverture, puis sur 30 jours.
  const part = (liste: Suivi["nouvelles"]) => {
    const nouveaux = liste.filter((p) => !p.wfg1).length;
    const pourcent = liste.length ? Math.round((nouveaux / liste.length) * 100) : 0;
    return { nouveaux, wfg1: liste.length - nouveaux, pourcent };
  };
  const ilYA30Jours = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const partTotale = part(s.nouvelles);
  const part30 = part(s.nouvelles.filter((p) => new Date(p.premiere).getTime() >= ilYA30Jours));

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Suivi" theme="clair">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 12 }}>
        {compteurs.map(([libelle, n]) => (
          <div key={libelle} style={{ border: "1px solid var(--bordure-douce)", borderRadius: 8, padding: 12 }}>
            <div style={{ fontSize: 12, opacity: 0.7 }}>{libelle}</div>
            <div style={{ fontSize: 26 }}>{nombre(n)}</div>
          </div>
        ))}
      </div>

      <h2 style={titreBloc}>Nouvelles personnes connectées</h2>
      <p style={precision}>
        {nombre(s.nouvelles.length)} depuis l&apos;ouverture · {nombre(s.nouvelles_30)} depuis 30 jours
      </p>
      <p style={precision}>
        Depuis l&apos;ouverture : {partTotale.pourcent} % nouveaux ({nombre(partTotale.nouveaux)}) ·{" "}
        {100 - partTotale.pourcent} % WFG 1 ({nombre(partTotale.wfg1)})
      </p>
      <p style={precision}>
        Depuis 30 jours : {part30.pourcent} % nouveaux ({nombre(part30.nouveaux)}) · {100 - part30.pourcent} % WFG 1 (
        {nombre(part30.wfg1)})
      </p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Nom</th>
            <th>Métier</th>
            <th>Première connexion</th>
            <th>Origine</th>
          </tr>
        </thead>
        <tbody>
          {s.nouvelles.map((p) => (
            <tr key={p.id}>
              <td>{lienMembre(p)}</td>
              <td>{p.metier ?? "—"}</td>
              <td>{jourEtHeure.format(new Date(p.premiere))}</td>
              <td>{p.wfg1 ? "WFG 1" : "nouveau"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 style={titreBloc}>Adresses refusées par Brevo</h2>
      {!refusees ? (
        <p style={precision}>Brevo ne répond pas pour l&apos;instant. Recharge la page dans un moment.</p>
      ) : (
        <>
          <p style={precision}>
            {nombre(aRetrouver)} à retrouver · {nombre(s.refusees.length - aRetrouver)} retrouvés
          </p>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Métier</th>
                <th>Projets</th>
                <th style={{ width: "30%" }}>Note</th>
                <th>Retrouvé</th>
              </tr>
            </thead>
            <tbody>
              {s.refusees.map((p) => (
                <tr key={p.id} style={p.retrouve_le ? { opacity: 0.55 } : undefined}>
                  <td>
                    {lienMembre(p)}
                    <div style={{ fontSize: 11, opacity: 0.7 }}>{p.email}</div>
                  </td>
                  <td>{p.metier ?? "—"}</td>
                  <td>{p.projets}</td>
                  <NoteRefusee profileId={p.id} nom={p.nom} note={p.note ?? ""} retrouve={!!p.retrouve_le} />
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2 style={titreBloc}>Cette semaine</h2>
      <table className={styles.table} style={{ maxWidth: 420 }}>
        <tbody>
          {semaine.map(([libelle, n]) => (
            <tr key={libelle}>
              <td>{libelle}</td>
              <td style={{ textAlign: "right" }}>{nombre(n)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 style={titreBloc}>Venus une fois, pas revenus</h2>
      <p style={precision}>{nombre(s.pas_revenus_total)} depuis plus de 30 jours</p>
      <table className={styles.table} style={{ maxWidth: 620 }}>
        <tbody>
          {s.pas_revenus.map((p) => (
            <tr key={p.id}>
              <td>{lienMembre(p)}</td>
              <td>{p.metier ?? "—"}</td>
              <td style={{ textAlign: "right" }}>depuis {p.jours_depuis} jours</td>
            </tr>
          ))}
        </tbody>
      </table>
    </PageShell>
  );
}
