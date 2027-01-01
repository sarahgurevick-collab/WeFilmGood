import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import { createClient } from "@/lib/supabase/server";
import { nomDuPays } from "@/lib/pays";
import NavAdmin from "../NavAdmin";
import styles from "../admin.module.css";
import Trancher from "./Trancher";

/**
 * Producteurs de WFG 1 classés CinéFan (30/12/2026, Sarah : « Alby James. Il
 * n'est pas du tout cinefan mais producteur », « sors-moi la liste des 100
 * avec société »). La règle du 08/10 a placé en CinéFan les producteurs de
 * WFG 1 jamais validés et sans projet ; elle tranche ici, un par un. Ceux qui
 * ont une société d'abord. Liste : 0518. Le même jour, les autres métiers
 * (« Regarde aussi les réalisateurs, comédiens et compositeurs ») : 0519.
 *
 * 01/01/2027 : l'onglet « CinéFans avec un métier » montrait les mêmes
 * personnes à cinq près ; Sarah : « Elle me semble redondante », « Oui,
 * réunis-les ». Il est retiré ; cette page reçoit ses quatre choix, le site,
 * les équipes, et la bio entière (« je ne peux pas lire sa bio en entier ») : 0525.
 */

type Ligne = {
  profile_id: string;
  metier: string;
  nom: string | null;
  email: string | null;
  societe: string | null;
  fonction: string | null;
  ville: string | null;
  pays: string | null;
  inscrit_le: string | null;
  bio: string | null;
  photo: boolean;
  trace_url: string | null;
  trace_metier: string | null;
  trace_films: string | null;
  trace_sure: boolean;
  trace_homonymes: number | null;
  trace_source: string | null;
  trace_preuve: string | null;
  autre_profil: boolean;
  site: string | null;
  equipes: string | null;
  bio_profil: boolean;
  venu_le: string | null;
};

// L'email du 31/12 (scripts/excuses-profils-non-valides.mjs) : son état est lu
// chez Brevo à chaque ouverture, par l'étiquette de l'envoi ; rien n'est gardé
// en base (01/01/2027, Sarah : « J'ai besoin de savoir si l'email est parti,
// s'il a été ouvert ou si l'email n'existe plus »). Du plus parlant au moins parlant.
const ETIQUETTE = "excuses-non-valides-wfg1";
const ETATS: { evenements: string[]; libelle: string; alerte?: boolean }[] = [
  { evenements: ["clicks"], libelle: "Ouvert, bouton cliqué" },
  { evenements: ["opened", "loadedByProxy"], libelle: "Ouvert" },
  { evenements: ["delivered"], libelle: "Arrivé, pas ouvert" },
  { evenements: ["hardBounces", "invalid"], libelle: "Adresse qui n’existe plus", alerte: true },
  { evenements: ["blocked", "spam", "error"], libelle: "Adresse bloquée", alerte: true },
  { evenements: ["softBounces", "deferred"], libelle: "Refusé (boîte pleine, domaine disparu…)", alerte: true },
  { evenements: ["requests"], libelle: "Parti" },
];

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

export const dynamic = "force-dynamic";

const METIERS: Record<string, string> = {
  producer: "Producteur",
  director: "Réalisateur",
  actor: "Comédien",
  composer: "Compositeur",
  editor: "Monteur",
  photodirector: "Directeur photo",
  animator2d3d: "Animateur 2D/3D",
  soundengineer: "Sound designer",
  hdecorator: "Chef décorateur",
  sfxcreator: "SFX",
};

export default async function ProducteursNonValidesPage() {
  const supabase = await createClient();
  const { data: admin } = await supabase.rpc("is_admin");
  if (admin !== true) redirect("/");

  const [{ data, error }, emails] = await Promise.all([supabase.rpc("producteurs_non_valides"), etatsDesEmails()]);
  const etatDe = (l: Ligne) => {
    if (!emails) return null;
    const vus = l.email ? emails.get(l.email.toLowerCase()) : undefined;
    if (!vus) return { libelle: "Pas d’email envoyé", alerte: false };
    return ETATS.find((e) => e.evenements.some((x) => vus.has(x))) ?? { libelle: "Parti", alerte: false };
  };
  // Une liste qui échoue ne doit pas passer pour une liste vide (30/12 : la
  // page montrait « (0) » partout alors que la base avait coupé la demande).
  if (error) console.error("Professionnels non validés : la liste a échoué", error.message);
  const lignes = (data ?? []) as Ligne[];
  // Le tri (30/12, Sarah : « un tri de ceux que tu trouves facilement sur
  // internet ») : d'abord ceux dont TMDB a une fiche au même nom et au même
  // métier, puis ceux dont la fiche est à regarder, puis le reste par métier.
  // En tête, ceux qui ont rempli les deux cases de la règle (01/01, Sarah :
  // « Si j'ai une réponse et qu'il remplit correctement = ok », « Oui, ces deux
  // cases » : une bio et une référence professionnelle).
  const complet = (l: Ligne) => l.bio_profil && Boolean(l.site);
  const remplis = lignes.filter(complet);
  const aTrancher = lignes.filter((l) => !complet(l));
  const sansTrace = aTrancher.filter((l) => !l.trace_url);
  const de = (m: string) => sansTrace.filter((l) => l.metier === m);
  const connus = ["producer", "director", "actor", "composer"];
  const groupes = [
    { titre: "Ont rempli leur bio et leur référence professionnelle", lignes: remplis },
    { titre: "Trouvés sur internet", lignes: aTrancher.filter((l) => l.trace_url && l.trace_sure) },
    { titre: "À regarder : autre métier, plusieurs personnes ou identité incertaine", lignes: aTrancher.filter((l) => l.trace_url && !l.trace_sure) },
    { titre: "Sans trace · Producteurs avec une société", lignes: de("producer").filter((l) => l.societe) },
    { titre: "Sans trace · Producteurs sans société", lignes: de("producer").filter((l) => !l.societe) },
    { titre: "Sans trace · Réalisateurs", lignes: de("director") },
    { titre: "Sans trace · Comédiens", lignes: de("actor") },
    { titre: "Sans trace · Compositeurs", lignes: de("composer") },
    { titre: "Sans trace · Autres talents", lignes: sansTrace.filter((l) => !connus.includes(l.metier)) },
  ];

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Professionnels non validés" theme="clair">
      {error && (
        <p role="alert" style={{ color: "#DA2C25", fontWeight: 600, marginBottom: 24 }}>
          La liste n’a pas pu être chargée. Recharge la page.
        </p>
      )}
      {groupes.map((g, i) => {
        const contenu = (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Métier sur WFG 1</th>
                <th>Société</th>
                <th>Lieu</th>
                <th>Inscrit sur WFG 1</th>
                <th>Email du 31/12</th>
                <th>Profil</th>
                <th>Sur internet</th>
                <th>Bio</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {g.lignes.map((l) => {
                const nom = (l.nom ?? "").trim();
                const etat = etatDe(l);
                const recherche = [nom, l.societe].filter(Boolean).map((x) => `"${x}"`).join(" ");
                return (
                  <tr key={l.profile_id}>
                    <td>
                      <Link
                        href={`/membres/${l.profile_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontSize: 14, textDecoration: "underline" }}
                      >
                        {nom || "Sans nom"}
                      </Link>
                      {l.email && <div style={{ fontSize: 12, opacity: 0.75 }}>{l.email}</div>}
                      {l.photo && <div style={{ fontSize: 12, opacity: 0.75 }}>A une photo</div>}
                      {l.autre_profil && <div style={{ fontSize: 12, color: "#DA2C25" }}>A un autre profil au même nom</div>}
                      {recherche && (
                        <div>
                          <a
                            href={`https://www.google.com/search?q=${encodeURIComponent(recherche)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: 12, opacity: 0.75, textDecoration: "underline" }}
                          >
                            Chercher sur internet
                          </a>
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: 13 }}>{METIERS[l.metier] ?? ""}</td>
                    <td style={{ fontSize: 13, maxWidth: 220, overflowWrap: "anywhere" }}>
                      {l.societe ?? ""}
                      {l.equipes && <div style={{ fontSize: 12, opacity: 0.75 }}>Équipe : {l.equipes}</div>}
                      {l.site && <div style={{ fontSize: 12, opacity: 0.75 }}>{l.site}</div>}
                    </td>
                    <td style={{ fontSize: 13 }}>
                      {[l.ville, l.pays ? (nomDuPays(l.pays) ?? l.pays) : null].filter(Boolean).join(", ")}
                    </td>
                    <td style={{ fontSize: 13, whiteSpace: "nowrap" }}>
                      {l.inscrit_le ? new Date(l.inscrit_le).toLocaleDateString("fr-FR") : ""}
                    </td>
                    <td style={{ fontSize: 13, maxWidth: 170, color: etat?.alerte ? "#DA2C25" : undefined }}>
                      {etat ? etat.libelle : "Suivi indisponible"}
                    </td>
                    <td style={{ fontSize: 13, whiteSpace: "nowrap" }}>
                      <div>Bio : {l.bio_profil ? "oui" : "non"}</div>
                      <div>Référence : {l.site ? "oui" : "non"}</div>
                      {l.venu_le && (
                        <div style={{ fontSize: 12, opacity: 0.75 }}>Venu le {new Date(l.venu_le).toLocaleDateString("fr-FR")}</div>
                      )}
                    </td>
                    <td style={{ fontSize: 13, maxWidth: 260 }}>
                      {l.trace_url && (
                        <>
                          <a href={l.trace_url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>
                            {l.trace_source === "web" ? "Source" : "Fiche TMDB"}
                          </a>
                          {l.trace_metier && ` · ${l.trace_metier}`}
                          {l.trace_preuve && <div style={{ fontSize: 12, opacity: 0.85 }}>{l.trace_preuve}</div>}
                          {l.trace_films && <div style={{ fontSize: 12, opacity: 0.75 }}>{l.trace_films}</div>}
                          {(l.trace_homonymes ?? 1) > 1 && (
                            <div style={{ fontSize: 12, color: "#DA2C25" }}>{l.trace_homonymes} personnes portent ce nom</div>
                          )}
                        </>
                      )}
                    </td>
                    <td style={{ fontSize: 13, maxWidth: 360, opacity: 0.8, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                      {l.bio && l.bio.length > 280 ? (
                        <details>
                          <summary style={{ cursor: "pointer" }}>{l.bio.slice(0, 280)}… <u>lire la suite</u></summary>
                          {l.bio.slice(280)}
                        </details>
                      ) : (
                        (l.bio ?? "")
                      )}
                    </td>
                    <td>
                      <Trancher profileId={l.profile_id} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        );
        const titre = `${g.titre} (${g.lignes.length})`;
        const styleTitre = { fontSize: 18, margin: "0 0 12px", fontWeight: 700 } as const;
        return i === 0 ? (
          <section key={g.titre} style={{ marginBottom: 40 }}>
            <h2 style={styleTitre}>{titre}</h2>
            {g.lignes.length > 0 && contenu}
          </section>
        ) : (
          <details key={g.titre} style={{ marginBottom: 40 }}>
            <summary style={{ ...styleTitre, cursor: "pointer" }}>{titre}</summary>
            {g.lignes.length > 0 && contenu}
          </details>
        );
      })}
    </PageShell>
  );
}
