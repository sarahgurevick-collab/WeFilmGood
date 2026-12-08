import { nomDuPays } from "@/lib/pays";
import Link from "next/link";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import NavAdmin from "../NavAdmin";
import formStyles from "@/components/form.module.css";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { positionDepuisCinq } from "@/lib/satisfaction";
import SelecteurAnnees from "./SelecteurAnnees";
import TableauFiches, { type LigneFiche } from "./TableauFiches";
import LienScenario from "../LienScenario";

/**
 * Le tableau de toutes les fiches de lecture — celles de WFG 1 et celles
 * rendues sur WFG 2 —, repris de la page « analysis-list-admin » de
 * l'ancien site, dont Sarah se sert très souvent.
 *
 * Les années se cochent, l'année en cours par défaut : les 5 800 fiches
 * d'un coup font une page lourde, et ce sont les deux dernières années
 * qui servent.
 *
 * Les fiches et les adresses des lecteurs ne sont lisibles qu'avec le
 * client à privilèges, ouvert ici seulement après la vérification admin.
 */

const PREMIERE_ANNEE = 2017;

type Heritee = {
  legacy_review_id: number;
  read_at: string | null;
  content: string | null;
  final_mark: number | null;
  author_rating: number | null;
  reader_legacy_id: number | null;
  /** 0 attribuée non écrite, 1 rendue à relire, 2 vérifiée (migration 0071). */
  statut?: number;
  project: {
    id: string;
    title: string;
    format: string | null;
    language: string | null;
    bandeau: string | null;
    owner: { id: string; full_name: string | null; country: string | null } | null;
  } | null;
};

type Rendue = {
  id: string;
  status: string;
  score: number | null;
  content: string | null;
  submitted_at: string;
  reader_id: string;
  project: Heritee["project"];
};

const PROJET =
  "project:projects(id, title, format, language, bandeau, owner:profiles!projects_owner_id_fkey(id, full_name, country))";

const STATUTS: Record<string, string> = {
  soumise: "À valider",
  validee_admin: "Publiée",
  rejetee_admin: "Rejetée",
};

/** L'analyse entière en texte brut : la recherche porte sur tout le texte. */
function texteBrut(texte: string | null, html: boolean): string {
  if (!texte) return "";
  return (html ? texte.replace(/<[^>]+>/g, " ") : texte)
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** La base ne renvoie que 1 000 lignes par demande : on lit par tranches. */
async function toutLire<T>(
  lire: (debut: number, fin: number) => PromiseLike<{ data: T[] | null }>,
): Promise<T[]> {
  const tranche = 1000;
  const lignes: T[] = [];
  for (let debut = 0; ; debut += tranche) {
    const { data } = await lire(debut, debut + tranche - 1);
    lignes.push(...(data ?? []));
    if (!data || data.length < tranche) return lignes;
  }
}

export default async function TableauFichesPage({
  searchParams,
}: {
  searchParams: Promise<{ annees?: string; q?: string }>;
}) {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");

  const admin = createAdminClient();
  if (!admin) redirect("/admin");

  const anneeEnCours = new Date().getFullYear();
  const { annees: brutes, q: qBrut } = await searchParams;
  const q = (qBrut ?? "").trim();
  const cochees = (
    brutes === undefined
      ? [anneeEnCours]
      : brutes
          .split(",")
          .map(Number)
          .filter((a) => a >= PREMIERE_ANNEE && a <= anneeEnCours + 1)
  ).sort((a, b) => b - a);

  // La colonne statut arrive avec la migration 0071 : tant qu'elle n'est
  // pas appliquée, toutes les fiches reprises passent pour vérifiées.
  const { error: sansStatut } = await admin
    .from("legacy_reading_reports")
    .select("statut")
    .limit(1);
  const colonneStatut = sansStatut ? "" : ", statut";

  const parAnnee = await Promise.all(
    cochees.map((annee) => {
      const debut = `${annee}-01-01`;
      const fin = `${annee + 1}-01-01`;
      return Promise.all([
        toutLire<Heritee>((a, b) =>
          admin
            .from("legacy_reading_reports")
            .select(
              `legacy_review_id, read_at, content, final_mark, author_rating, reader_legacy_id${colonneStatut}, ${PROJET}`,
            )
            .gte("read_at", debut)
            .lt("read_at", fin)
            .order("read_at", { ascending: false })
            .range(a, b)
            .returns<Heritee[]>(),
        ),
        toutLire<Rendue>((a, b) =>
          admin
            .from("reading_reports")
            .select(
              `id, status, score, content, submitted_at, reader_id, ${PROJET}`,
            )
            .gte("submitted_at", debut)
            .lt("submitted_at", fin)
            .order("submitted_at", { ascending: false })
            .range(a, b)
            .returns<Rendue[]>(),
        ),
      ]);
    }),
  );
  // Les fiches attribuées mais jamais écrites (statut 0) sont vides : on
  // ne les montre pas.
  const heritees = parAnnee.flatMap(([h]) => h).filter((f) => f.statut !== 0);
  const rendues = parAnnee.flatMap(([, r]) => r);

  // Lecteurs de WFG 1 : leur ancien profil (nom, adresse), sinon leur
  // compte WFG 2 quand le profil repris a déjà été rattaché.
  const idsAnciens = [
    ...new Set(
      heritees
        .map((f) => f.reader_legacy_id)
        .filter((id): id is number => id != null),
    ),
  ];
  const [{ data: anciens }, { data: rattaches }] = idsAnciens.length
    ? await Promise.all([
        admin
          .from("legacy_profiles")
          .select("legacy_user_id, full_name, email")
          .in("legacy_user_id", idsAnciens),
        admin
          .from("profiles")
          .select("id, full_name, legacy_user_id")
          .in("legacy_user_id", idsAnciens),
      ])
    : [{ data: [] }, { data: [] }];

  const lecteurAncien = new Map<
    number,
    { nom: string | null; email: string | null }
  >();
  for (const l of anciens ?? [])
    lecteurAncien.set(l.legacy_user_id, { nom: l.full_name, email: l.email });

  // Adresses des comptes WFG 2 : lecteurs rattachés sans profil repris,
  // et lecteurs des fiches rendues sur le nouveau site.
  const aChercher = new Map<string, string | null>();
  for (const p of rattaches ?? []) {
    if (!lecteurAncien.has(p.legacy_user_id)) aChercher.set(p.id, p.full_name);
  }
  for (const r of rendues)
    if (!aChercher.has(r.reader_id)) aChercher.set(r.reader_id, null);

  const { data: nomsWfg2 } = aChercher.size
    ? await admin
        .from("profiles")
        .select("id, full_name")
        .in("id", [...aChercher.keys()])
    : { data: [] };
  const comptes = new Map<
    string,
    { nom: string | null; email: string | null }
  >();
  await Promise.all(
    [...aChercher.keys()].map(async (id) => {
      const { data } = await admin.auth.admin.getUserById(id);
      comptes.set(id, {
        nom:
          nomsWfg2?.find((n) => n.id === id)?.full_name ??
          aChercher.get(id) ??
          null,
        email: data.user?.email ?? null,
      });
    }),
  );
  for (const p of rattaches ?? []) {
    if (!lecteurAncien.has(p.legacy_user_id)) {
      lecteurAncien.set(
        p.legacy_user_id,
        comptes.get(p.id) ?? { nom: p.full_name, email: null },
      );
    }
  }

  const lignes: LigneFiche[] = [
    ...heritees.map((f) => {
      const lecteur =
        f.reader_legacy_id != null
          ? lecteurAncien.get(f.reader_legacy_id)
          : undefined;
      return {
        cle: `h${f.legacy_review_id}`,
        date: f.read_at,
        lecteur: lecteur?.nom ?? null,
        lecteurEmail: lecteur?.email ?? null,
        scenariste: f.project?.owner?.full_name ?? null,
        titre: f.project?.title ?? null,
        projetId: f.project?.id ?? null,
        bandeau: f.project?.bandeau ?? null,
        format: f.project?.format ?? null,
        langue: f.project?.language ?? null,
        statut: f.statut === 1 ? "À valider" : "Vérifiée",
        note: f.final_mark,
        analyse: texteBrut(f.content, true),
        satisfaction: positionDepuisCinq(f.author_rating),
        // Relue sur WFG 1 jusqu'à la bascule : le A mène à la fiche, en
        // lecture seule.
        lienFiche:
          f.statut === 1 ? `/admin/fiches/ancienne/${f.legacy_review_id}` : null,
      };
    }),
    ...rendues.map((r) => {
      const lecteur = comptes.get(r.reader_id);
      return {
        cle: `r${r.id}`,
        date: r.submitted_at,
        lecteur: lecteur?.nom ?? null,
        lecteurEmail: lecteur?.email ?? null,
        scenariste: r.project?.owner?.full_name ?? null,
        titre: r.project?.title ?? null,
        projetId: r.project?.id ?? null,
        bandeau: r.project?.bandeau ?? null,
        format: r.project?.format ?? null,
        langue: r.project?.language ?? null,
        statut: STATUTS[r.status] ?? r.status,
        note: r.score,
        analyse: texteBrut(r.content, true),
        satisfaction: null,
        lienFiche: `/admin/fiches/${r.id}`,
      };
    }),
  ].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));

  // Les sélections de la Maison des Scénaristes (28/09) : par projet, et
  // la liste complète pour la saisie.
  const [{ data: selectionsLignes }, { data: selectionsConnues }] = await Promise.all([
    supabase.from("project_selections").select("project_id, libelle").order("libelle"),
    supabase.rpc("selections_disponibles"),
  ]);
  const selectionsDe: Record<string, string[]> = {};
  for (const l of (selectionsLignes ?? []) as { project_id: string; libelle: string }[]) {
    (selectionsDe[l.project_id] ??= []).push(l.libelle);
  }
  const connues = ((selectionsConnues ?? []) as { libelle: string }[]).map((x) => x.libelle);

  // La réalisation de chaque projet (08/12, Sarah : « j'aurais besoin ici
  // d'une colonne réalisation ») : les talents rattachés au projet comme
  // réalisateurs, et l'auteur quand « Réalisateur » est parmi ses métiers
  // (c'est ce que la fiche projet affiche, « Scénariste · Réalisateur »).
  const proprietaires = new Map<string, { id: string; nom: string | null }>();
  for (const f of [...heritees, ...rendues])
    if (f.project?.owner) proprietaires.set(f.project.id, { id: f.project.owner.id, nom: f.project.owner.full_name });
  // Le pays où habite l'auteur de chaque projet (08/12, Sarah : « j'aurai
  // aussi besoin d'afficher les pays »), écrit en français.
  const paysDe: Record<string, string> = {};
  for (const f of [...heritees, ...rendues]) {
    const pays = nomDuPays(f.project?.owner?.country);
    if (f.project && pays) paysDe[f.project.id] = pays;
  }
  const realisationDe: Record<string, string[]> = {};
  const idsProjets = [...proprietaires.keys()];
  const idsAuteurs = [...new Set([...proprietaires.values()].map((o) => o.id))];
  const tranches = <T,>(liste: T[]) =>
    Array.from({ length: Math.ceil(liste.length / 200) }, (_, i) => liste.slice(i * 200, i * 200 + 200));
  const [auteursRealisateurs, equipesRealisation] = await Promise.all([
    Promise.all(
      tranches(idsAuteurs).map((ids) =>
        admin.from("profile_roles").select("profile_id").eq("role_slug", "realisateur").in("profile_id", ids),
      ),
    ),
    Promise.all(
      tranches(idsProjets).map((ids) =>
        admin
          .from("project_co_authors")
          .select("project_id, invited_email, status, profile:profiles(full_name)")
          .eq("role_slug", "realisateur")
          .neq("status", "refuse")
          .in("project_id", ids)
          .returns<{ project_id: string; invited_email: string | null; status: string; profile: { full_name: string | null } | null }[]>(),
      ),
    ),
  ]);
  const realisent = new Set(auteursRealisateurs.flatMap((r) => (r.data ?? []).map((x) => x.profile_id as string)));
  // Les projets dont l'auteur réalise aussi : c'est le filtre « Réalisation »
  // (08/12, Sarah : « Les scénaristes qui réalisent aussi »).
  const auteurRealise: string[] = [];
  for (const [projet, auteur] of proprietaires) {
    if (!realisent.has(auteur.id)) continue;
    auteurRealise.push(projet);
    if (auteur.nom) (realisationDe[projet] ??= []).push(auteur.nom);
  }
  for (const c of equipesRealisation.flatMap((r) => r.data ?? [])) {
    const nom = c.profile?.full_name?.trim() || c.invited_email;
    if (nom && !(realisationDe[c.project_id] ?? []).includes(nom)) (realisationDe[c.project_id] ??= []).push(nom);
  }

  // Chercher un projet sans connaître l'année (31/10, Sarah) : titre ou
  // nom de l'auteur, dans tous les projets et dans les archives de lecture.
  type Trouve = { id: string; title: string; created_at: string; owner: { full_name: string | null } | null };
  let trouves: Trouve[] = [];
  const scenarioTrouve = new Map<string, string>();
  // Les années des fiches de lecture de chaque projet trouvé (16/11, Sarah).
  const anneesDe = new Map<string, Map<number, number>>();
  let archivesTrouvees: { id: string; titre: string; auteurs: string | null; appel: string | null; project_id: string | null }[] = [];
  if (q.length >= 2) {
    // Les mots tapés, dans l'ordre, séparés par un joker : « Lupin gentleman »
    // trouve « Lupin, gentleman cambrioleur » (virgules, tirets, parenthèses
    // du titre ne gênent plus, 19/11) ; ni l'apostrophe droite ou courbe (20/11).
    const motif = `%${q.split(/[\s%_,()'’‘ʼ`]+/).filter(Boolean).join("%")}%`;
    const COL = "id, title, created_at, owner:profiles!projects_owner_id_fkey(full_name)";
    const { data: auteurs } = await admin.from("profiles").select("id").ilike("full_name", motif).limit(200);
    const idsAuteurs = (auteurs ?? []).map((a) => a.id);
    const [{ data: parTitre }, { data: parAuteur }, { data: arch }] = await Promise.all([
      admin.from("projects").select(COL).or(`title.ilike.${motif},ancien_titre.ilike.${motif}`).limit(100).returns<Trouve[]>(),
      idsAuteurs.length
        ? admin.from("projects").select(COL).in("owner_id", idsAuteurs).limit(100).returns<Trouve[]>()
        : Promise.resolve({ data: [] as Trouve[] }),
      admin
        .from("archives_fiches_lecture")
        .select("id, titre, auteurs, appel, project_id")
        .or(`titre.ilike.${motif},auteurs.ilike.${motif}`)
        .limit(100),
    ]);
    const vus = new Set<string>();
    trouves = [...(parTitre ?? []), ...(parAuteur ?? [])].filter((p) => (vus.has(p.id) ? false : (vus.add(p.id), true)));
    archivesTrouvees = arch ?? [];
    if (trouves.length) {
      const ids = trouves.map((t) => t.id);
      const [{ data: hers }, { data: rend }] = await Promise.all([
        // Sans les fiches attribuées mais jamais écrites (statut 0), que le
        // tableau n'affiche pas : le compteur annonçait « (2) » pour une
        // seule fiche visible (03/12, « Les mains de sa mère »).
        admin.from("legacy_reading_reports").select("project_id, read_at").in("project_id", ids).neq("statut", 0).limit(2000),
        admin.from("reading_reports").select("project_id, submitted_at").in("project_id", ids).limit(2000),
      ]);
      const compter = (id: string, date: string | null) => {
        if (!date) return;
        const an = Number(date.slice(0, 4));
        const m = anneesDe.get(id) ?? new Map<number, number>();
        m.set(an, (m.get(an) ?? 0) + 1);
        anneesDe.set(id, m);
      };
      for (const h of (hers ?? []) as { project_id: string; read_at: string | null }[]) compter(h.project_id, h.read_at);
      for (const r of (rend ?? []) as { project_id: string; submitted_at: string | null }[]) compter(r.project_id, r.submitted_at);
    }
    // Le scénario à côté de chaque projet trouvé (01/11, Sarah) : plus besoin
    // de passer par l'écran des membres.
    if (trouves.length) {
      const { data: pdfs } = await admin
        .from("project_files")
        .select("project_id, storage_path")
        .eq("kind", "scenario")
        .in("project_id", trouves.map((t) => t.id))
        .order("uploaded_at", { ascending: true });
      const chemins = new Map((pdfs ?? []).map((f) => [f.project_id as string, f.storage_path as string]));
      if (chemins.size) {
        const { data: signes } = await admin.storage.from("scenarios").createSignedUrls([...chemins.values()], 60 * 60);
        const parChemin = new Map((signes ?? []).map((x) => [x.path, x.signedUrl]));
        for (const [projet, chemin] of chemins) {
          const url = parChemin.get(chemin);
          if (url) scenarioTrouve.set(projet, url);
        }
      }
    }
  }

  const annees: number[] = [];
  for (let a = Math.max(anneeEnCours, 2027); a >= PREMIERE_ANNEE; a--)
    annees.push(a);

  return (
    <PageShell nav="admin"
      avantTitre={<NavAdmin />}
     
      title="Projets"
      theme="clair"
    >
      <p className={formStyles.hint}>
        Toutes les analyses rendues par les lecteurs et les notes attribuées, de
        WFG 1 et du nouveau site.
      </p>

      <form action="/admin/fiches" style={{ marginTop: 20, display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Titre ou auteur, toutes années"
          aria-label="Chercher un projet, toutes années"
          style={{ flex: "1 1 260px", maxWidth: 420, padding: "8px 10px" }}
        />
        <button type="submit" className={formStyles.submit}>
          Chercher
        </button>
      </form>

      {q.length >= 2 && (
        <section style={{ marginTop: 16 }}>
          {trouves.length === 0 && archivesTrouvees.length === 0 && (
            <p className={formStyles.hint}>Aucun projet ni archive pour « {q} ».</p>
          )}
          {trouves.length > 0 && (
            <>
              <p className={formStyles.hint} style={{ marginBottom: 4 }}>
                Projets ({trouves.length})
              </p>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {trouves.map((p) => (
                  <li key={p.id}>
                    <Link href={`/projet/${p.id}`}>{p.title}</Link>
                    {p.owner?.full_name ? ` — ${p.owner.full_name}` : ""}
                    {anneesDe.has(p.id) && (
                      <>
                        {" · fiches de lecture : "}
                        {[...anneesDe.get(p.id)!.entries()]
                          .sort((x, y) => y[0] - x[0])
                          .map(([an, n], i) => (
                            <span key={an}>
                              {i > 0 && ", "}
                              <Link href={`/admin/fiches?annees=${an}&q=${encodeURIComponent(q)}`}>
                                {an}
                                {n > 1 ? ` (${n})` : ""}
                              </Link>
                            </span>
                          ))}
                      </>
                    )}
                    {scenarioTrouve.has(p.id) && (
                      <>
                        {" "}
                        <LienScenario href={scenarioTrouve.get(p.id)!} petit />
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          {archivesTrouvees.length > 0 && (
            <>
              <p className={formStyles.hint} style={{ marginBottom: 4, marginTop: 12 }}>
                Archives de lecture ({archivesTrouvees.length})
              </p>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {archivesTrouvees.map((a) => (
                  <li key={a.id}>
                    <Link href={a.project_id ? `/projet/${a.project_id}/fiches` : `/admin/archives-lecture?q=${encodeURIComponent(a.titre)}`}>
                      {a.titre}
                    </Link>
                    {a.auteurs ? ` — ${a.auteurs}` : ""}
                    {a.appel ? ` · ${a.appel}` : ""}
                    {a.project_id ? "" : " (projet absent de WFG 2)"}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {cochees.length === 0 ? (
        <>
          <div style={{ marginTop: 24 }}>
            <SelecteurAnnees annees={annees} cochees={cochees} />
          </div>
          <p className={formStyles.hint} style={{ marginTop: 16 }}>
            Coche une ou plusieurs années.
          </p>
        </>
      ) : (
        <TableauFiches
          lignes={lignes}
          uneSeuleAnnee={cochees.length === 1}
          selectionsDe={selectionsDe}
          realisationDe={realisationDe}
          auteurRealise={auteurRealise}
          paysDe={paysDe}
          selectionsConnues={connues}
          retour={`/admin/fiches?annees=${cochees.join(",")}`}
          selecteurAnnees={<SelecteurAnnees annees={annees} cochees={cochees} />}
        />
      )}
    </PageShell>
  );
}
