import { prenomAvantNom } from "@/lib/nom-realisateur";
import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { createClient } from "@/lib/supabase/server";
import adminStyles from "../admin.module.css";
import NavAdmin from "../NavAdmin";
import { ajouterFilmAVoir } from "../fiches/films-a-voir-actions";
import { choisirFilmCineCrush } from "../cinecrush/actions";

/**
 * Films proches (Sarah, 21/11/2026) : un outil d'administration, pour
 * toujours, qui l'aide à programmer le meilleur film en regard des projets
 * de WFG — par exemple le long métrage diffusé avec le CinéCrush de la semaine.
 *
 * Un seul champ de recherche par mots-clés, comme celui des Galaxies. D'un
 * côté les projets WFG qui y répondent, de l'autre les films de la base
 * (CNC, TMDB, Artemondo), chacun rangé par pourcentage de pertinence, du
 * plus fort au plus faible. Un projet choisi à gauche devient la recherche :
 * ses mots-clés remplacent ceux tapés.
 * Le calcul est dans la base (films_proches et projets_proches, 0307) : les
 * mots rares pèsent plus que les mots courants ; 100 % = tous les mots
 * cherchés retrouvés à l'identique.
 * En vert : le titre d'un film que Sarah a l'autorisation de diffuser.
 * Dans l'autre sens (29/11) : un film se cherche par son titre, et un film
 * choisi (« Ses projets proches ») devient la recherche à son tour : ses
 * mots-clés donnent les projets WFG qui lui ressemblent.
 */

type Film = {
  film_id: number;
  titre: string;
  annee: number | null;
  realisateur: string | null;
  genre: string | null;
  tmdb_id: number | null;
  resume: string | null;
  score: number;
  mots_communs: string[];
  mots_film: string[] | null;
  diffusion_autorisee: boolean;
  partenaire: string | null;
  lien: string | null;
  pays: string | null;
  source: string;
  pourcent: number | null;
  prix: string[] | null;
  cites: { project_id: string; titre: string; extrait: string | null }[] | null;
};

type Projet = {
  project_id: string;
  titre: string;
  format: string | null;
  score: number;
  mots_communs: string[];
  pourcent: number | null;
};

const ORIGINES = [
  { cle: "", libelle: "Tous les films" },
  { cle: "france", libelle: "Films français" },
  { cle: "etranger", libelle: "Films étrangers" },
  { cle: "realisatrices", libelle: "Réalisatrices Équitables" },
  { cle: "series", libelle: "Séries" },
  { cle: "documentaires", libelle: "DOKweb" },
];

type FilmTrouve = {
  film_id: number;
  titre: string;
  annee: number | null;
  realisateur: string | null;
  source: string;
  mots: string[] | null;
};

// « US, GB » → « États-Unis, Royaume-Uni »
const nomsPays = new Intl.DisplayNames(["fr"], { type: "region" });
const paysEnFrancais = (codes: string | null) =>
  (codes ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => {
      try {
        return nomsPays.of(c) ?? c;
      } catch {
        return c;
      }
    })
    .join(", ");

const jour = (d: string) =>
  new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
const sansDoublon = (mots: string[]) => [
  ...new Set(mots.map((m) => m.toLowerCase())),
];
const rouge = { color: "#DA2C25" };
const vert = { color: "#1E8E3E" };

export default async function FilmsProchesPage({
  searchParams,
}: {
  searchParams: Promise<{
    projet?: string;
    film?: string;
    q?: string;
    themes?: string;
    origine?: string;
    primes?: string;
    cites?: string;
    integre?: string;
    pour?: string;
  }>;
}) {
  const supabase = await createClient();
  const { data: estAdmin } = await supabase.rpc("is_admin");
  if (estAdmin !== true) redirect("/");

  const { projet: p, film: fi, q: qq, themes: th, origine: o, primes: pr, cites: ci, integre: ig, pour: po } = await searchParams;
  // Affichée sous une fiche à valider (23/11) : sans barre ni titre, pour ne pas la quitter.
  const integre = ig === "1";
  const projetId = /^[0-9a-f-]{36}$/i.test(p ?? "") ? p! : "";
  // Ouverte depuis une fiche (01/12, Sarah) : le projet de la fiche reste celui
  // à qui l'on ajoute des films, même quand on cherche ensuite par ses propres mots.
  const pourId = /^[0-9a-f-]{36}$/i.test(po ?? "") ? po! : "";
  const filmId = /^\d{1,9}$/.test(fi ?? "") ? Number(fi) : 0;
  const q = (qq ?? th ?? "").trim();
  const origine = ORIGINES.some((x) => x.cle === o) ? (o ?? "") : "";
  const primes = pr === "1";
  const cites = ci === "1";
  const mots = q
    .split(/[,;\n]+/)
    .map((x) => x.trim())
    .filter((x) => x.length >= 2);

  const lien = (r: { projet?: string; film?: number; q?: string; origine?: string; primes?: boolean; cites?: boolean }) => {
    const u = new URLSearchParams();
    if (r.projet) u.set("projet", r.projet);
    if (r.film) u.set("film", String(r.film));
    if (r.q) u.set("q", r.q);
    const og = r.origine ?? origine;
    if (og) u.set("origine", og);
    if (r.primes ?? primes) u.set("primes", "1");
    if (r.cites ?? cites) u.set("cites", "1");
    if (integre) u.set("integre", "1");
    if (pourId) u.set("pour", pourId);
    const t2 = u.toString();
    return `/admin/films-proches${t2 ? `?${t2}` : ""}`;
  };

  // Les derniers CinéCrush, en raccourci.
  const { data: crushs } = await supabase
    .from("cinecrush")
    .select("semaine, project_id, projects(title)")
    .order("semaine", { ascending: false })
    .limit(3);

  let projet: { id: string; title: string } | null = null;
  let motsProjet: string[] = [];
  if (projetId) {
    const [{ data: pr }, { data: mk }] = await Promise.all([
      supabase
        .from("projects")
        .select("id, title")
        .eq("id", projetId)
        .maybeSingle(),
      supabase
        .from("project_keywords")
        .select("keywords(label_fr)")
        .eq("project_id", projetId),
    ]);
    projet = pr;
    motsProjet = (
      (mk ?? []) as unknown as { keywords: { label_fr: string } | null }[]
    )
      .map((m) => m.keywords?.label_fr ?? "")
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, "fr"));
  }

  // Un film choisi : ses mots-clés deviennent la recherche.
  let film: FilmTrouve | null = null;
  if (filmId && !projet) {
    const { data } = await supabase.rpc("films_chercher", { p_id: filmId });
    film = ((data ?? []) as FilmTrouve[])[0] ?? null;
  }
  const motsFilm = film?.mots ?? [];
  const motsCherches = film ? motsFilm : mots;

  // Le projet à qui l'on conseille les films : celui de la fiche, sinon celui choisi.
  let cible: { id: string; title: string } | null = projet;
  if (pourId && pourId !== projet?.id) {
    const { data } = await supabase.from("projects").select("id, title").eq("id", pourId).maybeSingle();
    cible = data ?? projet;
  }
  const { data: dejaAVoir } = cible
    ? await supabase.from("projet_films_a_voir").select("film_id").eq("project_id", cible.id)
    : { data: [] };
  const dejaAjoutes = new Set((dejaAVoir ?? []).map((x) => Number(x.film_id)));
  // Le projet est programmé en CinéCrush : un film de la liste peut devenir
  // le long métrage proposé avec lui (26/12, Sarah ; 0506).
  const { data: crushDeLaCible } = cible
    ? await supabase.from("cinecrush").select("id, film_id").eq("project_id", cible.id).maybeSingle<{ id: string; film_id: number | null }>()
    : { data: null };
  const boutonCineCrush = (filmId: number) =>
    !cible || !crushDeLaCible ? null : Number(crushDeLaCible.film_id) === filmId ? (
      <span style={{ display: "block", fontSize: 13, color: "var(--dim)" }}>
        Long métrage du CinéCrush de {cible.title}
      </span>
    ) : (
      <form action={choisirFilmCineCrush} style={{ marginTop: 4 }}>
        <input type="hidden" name="project_id" value={cible.id} />
        <input type="hidden" name="film_id" value={filmId} />
        <button type="submit" style={{ fontSize: 13, cursor: "pointer" }}>
          Choisir pour le CinéCrush de {cible.title}
        </button>
      </form>
    );
  const boutonAVoir = (filmId: number) =>
    !cible ? null : dejaAjoutes.has(filmId) ? (
      <span style={{ display: "block", fontSize: 13, color: "var(--dim)" }}>
        Dans les films à voir de {cible.title}
      </span>
    ) : (
      <form action={ajouterFilmAVoir} style={{ marginTop: 4 }}>
        <input type="hidden" name="project_id" value={cible.id} />
        <input type="hidden" name="film_id" value={filmId} />
        <input type="hidden" name="retour" value="/admin/films-proches" />
        <button type="submit" style={{ fontSize: 13, cursor: "pointer" }}>
          Ajouter aux films à voir de {cible.title}
        </button>
      </form>
    );

  const boutonAjout = (filmId: number) => (
    <>
      {boutonAVoir(filmId)}
      {boutonCineCrush(filmId)}
    </>
  );

  const cherche = !!projet || !!film || mots.length > 0;
  let films: Film[] = [];
  let projets: Projet[] = [];
  let parTitre: { id: string; title: string; ancien_titre: string | null }[] =
    [];
  let filmsParTitre: FilmTrouve[] = [];
  if (cherche) {
    const motif = `%${q.replace(/[%_,()]/g, " ")}%`;
    const [f, pp, t, ft] = await Promise.all([
      supabase.rpc("films_proches", {
        p_project: projet?.id ?? null,
        p_mots: projet ? null : motsCherches,
        p_limite: 60,
        p_origine: origine || null,
        p_primes: primes,
        p_cites: cites,
      }),
      supabase.rpc("projets_proches", {
        p_project: projet?.id ?? null,
        p_mots: projet ? null : motsCherches,
        p_limite: 60,
      }),
      // comme dans les Galaxies : ce qui est tapé peut aussi être un titre
      !projet && !film && q.length >= 3
        ? supabase
            .from("projects")
            .select("id, title, ancien_titre")
            .or(`title.ilike.${motif},ancien_titre.ilike.${motif}`)
            .order("title")
            .limit(8)
        : Promise.resolve({ data: [] }),
      // ce qui est tapé peut aussi être le titre d'un film de la base
      !projet && !film && q.length >= 2
        ? supabase.rpc("films_chercher", { p_texte: q, p_limite: 8 })
        : Promise.resolve({ data: [] }),
    ]);
    films = (f.data ?? []) as Film[];
    projets = (pp.data ?? []) as Projet[];
    parTitre = (t.data ?? []) as typeof parTitre;
    filmsParTitre = (ft.data ?? []) as FilmTrouve[];
  }

  // Documentaires venus de dokweb (14/12) : les sociétés à qui demander l'autorisation.
  const { data: contacts } = films.length
    ? await supabase.rpc("films_contacts_des", { p_ids: films.map((f) => f.film_id) })
    : { data: [] };
  const contactsDe = new Map<number, { societe: string; emails: string[] }[]>();
  for (const c of (contacts ?? []) as { film_id: number; societe: string; emails: string[] }[]) {
    contactsDe.set(c.film_id, [...(contactsDe.get(c.film_id) ?? []), c]);
  }

  const pertinence = (n: number | null) => (
    <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{n ?? 0} %</span>
  );

  return (
    <Coque integre={integre}>
      <form
        className={formStyles.field}
        style={{ margin: "8px 0 12px", maxWidth: 640 }}
      >
        <input
          name="q"
          defaultValue={projet || film ? "" : q}
          placeholder="Chercher un projet, un thème, un mot-clé…"
          aria-label="Chercher un projet, un thème, un mot-clé"
          autoFocus={!cherche}
        />
        {integre && <input type="hidden" name="integre" value="1" />}
        {pourId && <input type="hidden" name="pour" value={pourId} />}
        {origine && <input type="hidden" name="origine" value={origine} />}
        {primes && <input type="hidden" name="primes" value="1" />}
        {cites && <input type="hidden" name="cites" value="1" />}
      </form>

      {/* sous une fiche de lecture, les CinéCrush n'ont rien à faire (29/11, Sarah) */}
      {!integre && (crushs ?? []).length > 0 && (
        <p className={formStyles.hint}>
          Les derniers CinéCrush :{" "}
          {(crushs ?? []).map((c, i) => {
            const pr = c.projects as unknown as { title: string } | null;
            return (
              <span key={c.project_id + c.semaine}>
                {i > 0 && " · "}
                <Link href={lien({ projet: c.project_id })}>
                  {pr?.title ?? "Projet"}
                </Link>{" "}
                (semaine du {jour(c.semaine)})
              </span>
            );
          })}
        </p>
      )}

      {projet && (
        <section style={{ margin: "16px 0" }}>
          <h2 style={{ marginBottom: 4 }}>
            <Link href={`/projet/${projet.id}`}>{projet.title}</Link>{" "}
            <Link href={lien({})} style={{ fontSize: 14, fontWeight: 400 }}>
              Retirer
            </Link>
          </h2>
          <p className={formStyles.hint}>
            {motsProjet.length
              ? `Ses mots-clés : ${motsProjet.join(", ")}`
              : "Ce projet n'a pas encore de mots-clés : cherche par thèmes."}
          </p>
        </section>
      )}

      {film && (
        <section style={{ margin: "16px 0" }}>
          <h2 style={{ marginBottom: 4 }}>
            {film.titre}{" "}
            <Link href={lien({})} style={{ fontSize: 14, fontWeight: 400 }}>
              Retirer
            </Link>
          </h2>
          <p className={formStyles.hint}>
            {[film.annee, prenomAvantNom(film.realisateur)].filter(Boolean).join(" · ")}
            {motsFilm.length > 0 && <br />}
            {motsFilm.length > 0 && `Ses mots-clés : ${motsFilm.join(", ")}`}
          </p>
        </section>
      )}

      {cherche && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 32,
            alignItems: "flex-start",
            marginTop: 20,
          }}
        >
          <section style={{ flex: "1 1 340px", minWidth: 0 }}>
            <h2>Projets WFG</h2>
            {parTitre.length > 0 && (
              <ul style={{ paddingLeft: 18, marginBottom: 12 }}>
                {parTitre.map((x) => (
                  <li key={x.id}>
                    <Link href={lien({ projet: x.id })}>
                      <strong>{x.title}</strong>
                    </Link>
                    {x.ancien_titre && (
                      <span style={{ color: "var(--dim)" }}>
                        {" "}
                        (ancien titre : {x.ancien_titre})
                      </span>
                    )}
                    <span style={{ color: "var(--dim)" }}>
                      {" "}
                      — par son titre
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {projets.length === 0 && parTitre.length === 0 && (
              <p>Aucun projet ne porte ces thèmes.</p>
            )}
            {projets.length > 0 && (
              <table className={adminStyles.table}>
                <tbody>
                  {projets.map((x) => (
                    <tr key={x.project_id}>
                      <td style={{ width: 56, verticalAlign: "top" }}>
                        {pertinence(x.pourcent)}
                      </td>
                      <td style={{ verticalAlign: "top" }}>
                        <Link href={`/projet/${x.project_id}`}>
                          <strong>{x.titre}</strong>
                        </Link>
                        <br />
                        <span style={rouge}>
                          {sansDoublon(x.mots_communs).join(", ")}
                        </span>
                        <br />
                        <Link
                          href={lien({ projet: x.project_id })}
                          style={{ fontSize: 13 }}
                        >
                          Ses films proches
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section style={{ flex: "2 1 520px", minWidth: 0 }}>
            <h2>Films</h2>
            <nav
              className={adminStyles.annees}
              aria-label="Origine des films"
              style={{ marginBottom: 12 }}
            >
              {ORIGINES.map((x) => (
                <Link
                  key={x.cle}
                  href={lien({
                    projet: projetId,
                    film: film?.film_id,
                    q: projet || film ? "" : q,
                    origine: x.cle,
                  })}
                  className={
                    x.cle === origine
                      ? adminStyles.anneeActive
                      : adminStyles.annee
                  }
                >
                  {x.libelle}
                </Link>
              ))}
              {/* filtre : seulement les films ayant reçu au moins un prix */}
              <Link
                href={lien({
                  projet: projetId,
                  film: film?.film_id,
                  q: projet || film ? "" : q,
                  primes: !primes,
                })}
                className={primes ? adminStyles.anneeActive : adminStyles.annee}
              >
                Films primés
              </Link>
              {/* filtre : films recommandés ou comparés dans les fiches de lecture */}
              <Link
                href={lien({
                  projet: projetId,
                  film: film?.film_id,
                  q: projet || film ? "" : q,
                  cites: !cites,
                })}
                className={cites ? adminStyles.anneeActive : adminStyles.annee}
              >
                Films cités
              </Link>
            </nav>
            {filmsParTitre.length > 0 && (
              <ul style={{ paddingLeft: 18, marginBottom: 12 }}>
                {filmsParTitre.map((x) => (
                  <li key={x.film_id}>
                    <strong>{x.titre}</strong>
                    <span style={{ color: "var(--dim)" }}>
                      {" "}
                      {[x.annee, prenomAvantNom(x.realisateur), x.source === "tmdb-serie" ? "série" : null]
                        .filter(Boolean)
                        .join(" · ")}
                      {" "}— par son titre
                    </span>
                    {" · "}
                    <Link href={lien({ film: x.film_id })} style={{ fontSize: 13 }}>
                      Ses projets proches
                    </Link>
                    {boutonAjout(x.film_id)}
                  </li>
                ))}
              </ul>
            )}
            {films.length === 0 && filmsParTitre.length === 0 && (
              <p>Aucun film ne partage ces thèmes.</p>
            )}
            {films.length > 0 && (
              <table className={adminStyles.table}>
                <tbody>
                  {films.map((f) => {
                    const communs = sansDoublon(f.mots_communs);
                    const autresMots = (f.mots_film ?? []).filter(
                      (m) => !communs.includes(m.toLowerCase()),
                    );
                    return (
                      <tr key={f.film_id}>
                        <td style={{ width: 56, verticalAlign: "top" }}>
                          {pertinence(f.pourcent)}
                        </td>
                        <td style={{ verticalAlign: "top" }}>
                          {/* en vert : un film que Sarah a l'autorisation de diffuser */}
                          <strong
                            style={f.diffusion_autorisee ? vert : undefined}
                          >
                            {f.titre}
                          </strong>{" "}
                          <span style={{ color: "var(--dim)" }}>
                            {[
                              f.annee,
                              prenomAvantNom(f.realisateur),
                              paysEnFrancais(f.pays),
                              f.source === "tmdb-serie" ? "série" : null,
                              f.genre,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                          {f.prix && f.prix.length > 0 && (
                            <span style={{ fontSize: 13 }}>
                              {" "}
                              🏆 Primé ({f.prix.length})
                            </span>
                          )}
                          <br />
                          <span style={rouge}>{communs.join(", ")}</span>
                          {autresMots.length > 0 && (
                            <span style={{ color: "var(--dim)" }}>
                              {" "}
                              · {autresMots.join(", ")}
                            </span>
                          )}
                          {contactsDe.get(f.film_id)?.map((c, i) => (
                            <span key={i} style={{ display: "block", fontSize: 13 }}>
                              {c.societe}
                              {c.emails.map((e) => (
                                <span key={e}>
                                  {" · "}
                                  <a href={`mailto:${e}`}>{e}</a>
                                </span>
                              ))}
                            </span>
                          ))}
                          {f.cites && f.cites.length > 0 && (
                            <span style={{ display: "block", fontSize: 13 }}>
                              Cité dans la fiche de lecture de :{" "}
                              {f.cites.map((c, i) => (
                                <span key={c.project_id}>
                                  {i > 0 && ", "}
                                  <Link href={`/projet/${c.project_id}`}>
                                    {c.titre}
                                  </Link>
                                </span>
                              ))}
                            </span>
                          )}
                          {film?.film_id !== f.film_id && (
                            <Link
                              href={lien({ film: f.film_id })}
                              style={{ display: "block", fontSize: 13 }}
                            >
                              Ses projets proches
                            </Link>
                          )}
                          {/* un projet est choisi : on peut conseiller ce film à son auteur */}
                          {boutonAjout(f.film_id)}
                          <details style={{ marginTop: 4 }}>
                            <summary
                              style={{ cursor: "pointer", fontSize: 13 }}
                            >
                              Résumé
                            </summary>
                            <p style={{ margin: "4px 0" }}>{f.resume}</p>
                            {f.prix && f.prix.length > 0 && (
                              <p style={{ margin: "4px 0" }}>
                                <strong>Prix :</strong> {f.prix.join(" · ")}
                              </p>
                            )}
                            {f.lien && (
                              <a href={f.lien} target="_blank" rel="noreferrer">
                                {f.source === "tmdb-serie"
                                  ? "Voir la page de la série"
                                  : "Voir la page du film"}
                                {f.partenaire ? ` (${f.partenaire})` : ""}
                              </a>
                            )}
                            {f.lien && f.tmdb_id && " · "}
                            {f.tmdb_id && (
                              <a
                                href={`https://www.themoviedb.org/movie/${f.tmdb_id}?language=fr`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Voir l&apos;affiche
                              </a>
                            )}
                          </details>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </Coque>
  );
}

function Coque({ integre, children }: { integre: boolean; children: ReactNode }) {
  if (integre) {
    return (
      <div className="clair" style={{ background: "var(--bg)", color: "var(--fg)", padding: 16, minHeight: "100vh" }}>
        {children}
      </div>
    );
  }
  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Films proches" theme="clair">
      {children}
    </PageShell>
  );
}
