import "server-only";
import { moisDe, moisFini } from "@/lib/cinecrush-mois";
import { prenomAvantNom } from "@/lib/nom-realisateur";
import { nomDuPays } from "@/lib/pays";
import { createAdminClient } from "@/lib/supabase/admin";
import { lecteurBandeAnnonce } from "@/lib/videopitch";

/**
 * Le CinéCrush Slate (27/12/2026, Sarah) : la page de fin de mois. Les quatre
 * projets du mois classés par note moyenne, une fois la quatrième semaine
 * finie — jamais avant : les notes restent secrètes pendant le mois.
 *
 * Tout est lu par le serveur (clé de service) : un membre ne lit que ses
 * propres notes dans la base. C'est la page qui choisit ensuite ce qu'elle
 * montre à qui :
 *   - sans compte : rang, image, titre, PRÉNOM de l'auteur, note moyenne
 *     (« la note seule pour le public », « Pas le nom dans un premier temps ») ;
 *   - membre connecté : en plus, nombre de votes, votes par pays, nombre
 *     d'avis, long métrage de la semaine.
 */

export type LigneSlate = {
  id: string;
  semaine: string;
  projetId: string;
  auteurId: string;
  titre: string;
  /** Le prénom seul de l'auteur. */
  prenom: string | null;
  vignette: string | null;
  /** null : personne n'a noté ce projet. */
  note: number | null;
  votes: number;
  avis: number;
  /** Les votes par pays, du plus nombreux au moins nombreux. */
  pays: { nom: string; votes: number; /** Le code à deux lettres, pour le drapeau. */ code: string | null; /** La note moyenne donnée depuis ce pays. */ note: number }[];
  film: string | null;
  /** Pour mémoire sur le Line-up, une fois la semaine finie (30/12/2026, Sarah) : titre, réalisateur · année, lecteur du trailer. */
  filmDetail?: { titre: string; infos: string; trailer: string | null } | null;
  /** Un long métrage est offert cette semaine-là (son titre reste caché pendant le mois). */
  aFilm: boolean;
  /** Pendant le mois en cours : la semaine est passée, en cours ou à venir. null : mois fini. */
  etat: "passee" | "encours" | "avenir" | null;
};

export type Slate = {
  mois: string;
  lignes: LigneSlate[];
  /** Les mois finis qui ont un palmarès, du plus ancien au plus récent. */
  moisFinis: string[];
  /**
   * Le mois n'est pas fini (29/12/2026, Sarah : « mode En direct / Semaine en
   * cours ») : les lignes sont dans l'ordre des semaines, sans note, sans
   * nombre de votes et sans titre de film — seuls le nombre d'avis et les
   * pays se montrent avant la fin du mois.
   */
  enDirect: boolean;
  /** Le mois en cours, s'il n'est pas fini : la page qui s'ouvre par le Menu. */
  moisEnCours: string | null;
  /** Le mois en cours n'a aucun projet : c'est le prochain mois programmé qui se montre à sa place. */
  enAvance?: boolean;
};

/**
 * Pendant le mois, les projets des semaines à venir se montrent déjà, par
 * leur titre et leur image seulement (29/12/2026, Sarah : « Un titre et une
 * image, cela ne dit rien du film. Cela reste une surprise car on ne sait pas
 * de quoi parle le projet »). false : leur carte ne porterait que la date.
 */
export const PROCHAINS_VISIBLES = true;

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Toutes les lignes d'une lecture : la base n'en rend que mille à la fois. */
async function toutes<T>(lire: (de: number, a: number) => PromiseLike<{ data: T[] | null }>): Promise<T[]> {
  const PAQUET = 1000;
  const lignes: T[] = [];
  for (let de = 0; ; de += PAQUET) {
    const { data } = await lire(de, de + PAQUET - 1);
    lignes.push(...(data ?? []));
    if (!data || data.length < PAQUET) return lignes;
  }
}

async function dimancheEnCours(admin: Admin): Promise<string | null> {
  const { data } = await admin.rpc("dimanche_de_la_semaine");
  return typeof data === "string" ? data : null;
}

/** Les mois finis où un CinéCrush a été programmé. */
async function moisFinis(admin: Admin, dimanche: string): Promise<string[]> {
  const { data } = await admin.from("cinecrush").select("semaine").order("semaine", { ascending: true });
  const mois = new Set(((data ?? []) as { semaine: string }[]).map((c) => moisDe(c.semaine)));
  return [...mois].filter((m) => moisFini(m, dimanche));
}

/**
 * Tant que le mois en cours n'a aucun projet, le Menu ouvre le prochain mois
 * programmé (29/12/2026, Sarah : « Pourrais-tu afficher la présentation de
 * janvier ») : ce mois-là, ou null si le mois en cours a déjà un projet.
 */
export async function moisEnAvance(admin: Admin, dimanche: string): Promise<string | null> {
  const courant = moisDe(dimanche);
  const { data } = await admin
    .from("cinecrush")
    .select("semaine")
    .gte("semaine", `${courant}-01`)
    .order("semaine", { ascending: true })
    .limit(1);
  const premiere = (data?.[0] as { semaine: string } | undefined)?.semaine;
  return premiere && moisDe(premiere) > courant ? moisDe(premiere) : null;
}

/**
 * Le Slate d'un mois « AAAA-MM », ou du dernier mois fini si `mois` est vide.
 * null : pas de mois fini, mois inconnu, ou mois pas encore fini.
 */
export async function slateDuMois(
  mois: string | undefined,
  options: {
    /** Sans mois demandé, ouvrir le mois en cours plutôt que le dernier mois fini. */
    enDirect?: boolean;
    /** Avant le lancement, pour qui n'est pas de l'administration : ce seul projet. */
    seulementProjet?: string;
    /** … sauf pour un mois d'avant celui-ci (les mois d'essai), montré en entier. */
    toutAvant?: string;
    /** Pour le palmarès d'essai : les lignes entières, sans rien masquer du mois en cours. */
    sansVoile?: boolean;
    /** L'administration peut ouvrir un mois à venir, pour voir sa programmation. */
    aVenir?: boolean;
  } = {},
): Promise<Slate | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const dimanche = await dimancheEnCours(admin);
  if (!dimanche) return null;
  const finis = await moisFinis(admin, dimanche);
  const courant = moisDe(dimanche);
  const moisEnCours = finis.includes(courant) ? null : courant;
  const avance = options.enDirect ? await moisEnAvance(admin, dimanche) : null;
  const choisi = mois ?? (options.enDirect ? (avance ?? courant) : finis[finis.length - 1]);
  if (!choisi || !/^\d{4}-\d{2}$/.test(choisi)) return null;
  const enAvance = choisi === avance;
  const enDirect = choisi === moisEnCours || enAvance || (options.aVenir === true && choisi > courant);
  const seulement = options.toutAvant && choisi < options.toutAvant ? undefined : options.seulementProjet;
  if (!enDirect && !finis.includes(choisi)) return null;

  type Crush = {
    id: string;
    semaine: string;
    project: {
      id: string;
      title: string;
      owner_id: string;
      files: { storage_path: string; kind: string }[];
    } | null;
    film: {
      titre: string;
      titre_affiche: string | null;
      realisateur: string | null;
      annee_sortie: number | null;
      annee_agrement: number | null;
      bande_annonce: string | null;
    } | null;
  };
  const { data: crushsBruts } = await admin
    .from("cinecrush")
    .select(
      "id, semaine, project:projects(id, title, owner_id, files:project_files(storage_path, kind)), film:films_cnc(titre, titre_affiche, realisateur, annee_sortie, annee_agrement, bande_annonce)",
    )
    .gte("semaine", `${choisi}-01`)
    .lte("semaine", `${choisi}-28`)
    .order("semaine", { ascending: true })
    .returns<Crush[]>();
  const crushs = (crushsBruts ?? []).filter(
    (c) => c.project && (!seulement || c.project.id === seulement),
  );
  if (crushs.length === 0) return enDirect ? { mois: choisi, lignes: [], moisFinis: finis, enDirect, moisEnCours, enAvance } : null;
  const ids = crushs.map((c) => c.id);

  const [votes, avis, { data: auteurs }, { data: signes }] = await Promise.all([
    toutes<{ cinecrush_id: string; note: number; profil: { country: string | null } | null }>((de, a) =>
      admin
        .from("cinecrush_votes")
        .select("cinecrush_id, note, profil:profiles(country)")
        .in("cinecrush_id", ids)
        .order("cree_le", { ascending: true })
        .range(de, a)
        .returns<{ cinecrush_id: string; note: number; profil: { country: string | null } | null }[]>(),
    ),
    Promise.all(
      ids.map((id) =>
        admin
          .from("cinecrush_commentaires")
          .select("id", { count: "exact", head: true })
          .eq("cinecrush_id", id)
          .eq("statut", "publie"),
      ),
    ),
    admin
      .from("profiles")
      .select("id, first_name, full_name")
      .in("id", crushs.map((c) => c.project!.owner_id)),
    admin.storage.from("project-media").createSignedUrls(
      crushs
        .map((c) => c.project!.files.find((f) => f.kind === "vignette")?.storage_path)
        .filter((c): c is string => !!c),
      60 * 60,
    ),
  ]);
  const prenomDe = new Map(
    ((auteurs ?? []) as { id: string; first_name: string | null; full_name: string | null }[]).map((p) => [
      p.id,
      p.first_name?.trim() || p.full_name?.trim().split(/\s+/)[0] || null,
    ]),
  );
  const urlDe = new Map((signes ?? []).map((s) => [s.path, s.signedUrl]));

  const lignes: LigneSlate[] = crushs.map((c, i) => {
    const siens = votes.filter((v) => v.cinecrush_id === c.id);
    const parPays = new Map<string, { votes: number; somme: number }>();
    for (const v of siens) {
      const code = v.profil?.country?.trim().toUpperCase();
      if (!code) continue;
      const d = parPays.get(code) ?? { votes: 0, somme: 0 };
      parPays.set(code, { votes: d.votes + 1, somme: d.somme + v.note });
    }
    const chemin = c.project!.files.find((f) => f.kind === "vignette")?.storage_path;
    const film = c.film
      ? [
          c.film.titre_affiche || c.film.titre,
          [prenomAvantNom(c.film.realisateur), c.film.annee_sortie ?? c.film.annee_agrement].filter(Boolean).join(" · "),
        ]
          .filter(Boolean)
          .join(", ")
      : null;
    return {
      id: c.id,
      semaine: c.semaine,
      projetId: c.project!.id,
      auteurId: c.project!.owner_id,
      titre: c.project!.title,
      prenom: prenomDe.get(c.project!.owner_id) ?? null,
      vignette: chemin ? (urlDe.get(chemin) ?? null) : null,
      note: siens.length ? siens.reduce((s, v) => s + v.note, 0) / siens.length : null,
      votes: siens.length,
      avis: avis[i].count ?? 0,
      pays: [...parPays]
        .map(([code, d]) => ({ nom: nomDuPays(code) ?? code, votes: d.votes, code: code.length === 2 ? code : null, note: d.somme / d.votes }))
        .sort((x, y) => y.votes - x.votes || x.nom.localeCompare(y.nom, "fr")),
      film,
      filmDetail: c.film
        ? {
            titre: c.film.titre_affiche || c.film.titre,
            infos: [prenomAvantNom(c.film.realisateur), c.film.annee_sortie ?? c.film.annee_agrement].filter(Boolean).join(" · "),
            trailer: lecteurBandeAnnonce(c.film.bande_annonce),
          }
        : null,
      aFilm: !!c.film,
      etat: null,
    };
  });
  if (options.sansVoile) return { mois: choisi, lignes, moisFinis: finis, enDirect, moisEnCours, enAvance };
  if (enDirect) {
    // Pendant le mois : l'ordre des semaines, et rien de ce qui se révèle à
    // la fin (note, nombre de votes, votes par pays, titre du film).
    lignes.sort((x, y) => x.semaine.localeCompare(y.semaine));
    for (const l of lignes) {
      l.etat = l.semaine < dimanche ? "passee" : l.semaine === dimanche ? "encours" : "avenir";
      l.note = null;
      l.votes = 0;
      l.film = null;
      // Le film se dit pour mémoire dès que sa semaine est finie (30/12/2026,
      // Sarah) ; avant, il reste une surprise.
      if (l.etat !== "passee") l.filmDetail = null;
      l.pays = l.pays.map((p) => ({ ...p, votes: 0, note: 0 }));
      // À venir : le titre et l'image, rien d'autre (ni auteur, ni lien vers la fiche).
      if (l.etat === "avenir") {
        Object.assign(l, { projetId: "", auteurId: "", prenom: null, avis: 0, pays: [], aFilm: false });
        if (!PROCHAINS_VISIBLES) Object.assign(l, { titre: "", vignette: null });
      }
    }
    return { mois: choisi, lignes, moisFinis: finis, enDirect, moisEnCours, enAvance };
  }
  // Le classement : la meilleure note d'abord ; à note égale, le plus de
  // votes ; un projet que personne n'a noté vient en dernier.
  lignes.sort((x, y) => (y.note ?? -1) - (x.note ?? -1) || y.votes - x.votes || x.semaine.localeCompare(y.semaine));
  return { mois: choisi, lignes, moisFinis: finis, enDirect: false, moisEnCours };
}

/** Un Slate fictif, pour que l'administration voie le rendu avant le lancement. */
export const SLATE_EXEMPLE: Slate = {
  mois: "2027-01",
  moisFinis: ["2026-12", "2027-01"],
  enDirect: false,
  moisEnCours: null,
  lignes: [
    { note: 4.3, votes: 128, avis: 61, pays: [["FR", 84, 4.4], ["BE", 21, 4.1], ["CA", 12, 4.2], ["CH", 6, 3.9], ["MA", 5, 4.0]] },
    { note: 4.0, votes: 104, avis: 49, pays: [["FR", 70, 4.0], ["CH", 15, 4.1], ["BE", 11, 3.8], ["SN", 8, 4.2]] },
    { note: 3.4, votes: 97, avis: 42, pays: [["FR", 81, 3.4], ["CA", 16, 3.5]] },
    { note: 3.1, votes: 83, avis: 35, pays: [["FR", 83, 3.1]] },
  ].map((l, i) => ({
    id: `exemple-${i}`,
    semaine: `2027-01-${String(3 + 7 * i).padStart(2, "0")}`,
    projetId: "",
    auteurId: "",
    titre: `Projet ${i + 1}`,
    prenom: "Prénom",
    vignette: null,
    note: l.note,
    votes: l.votes,
    avis: l.avis,
    pays: (l.pays as [string, number, number][]).map(([code, votes, note]) => ({ nom: nomDuPays(code) ?? code, votes, code, note })),
    film: "Titre du film, Réalisateur · 2015",
    aFilm: true,
    etat: null,
  })),
};

/** Le mois du palmarès d'essai : décembre 2026, d'avant les premiers vrais projets. */
const MOIS_ESSAI = "2026-12";

/**
 * Les titres du palmarès d'essai de décembre (01/01/2027, Sarah : « Voilà les
 * titres pour la page des projets de décembre »), pour qu'il ne répète pas les
 * quatre faux projets de janvier. Dans l'ordre du classement.
 */
const TITRES_ESSAI = ["PROTOTYPE", "MAQUETTE", "ESSAI", "SPÉCIMEN"];

/**
 * Le palmarès d'essai (29/12/2026, Sarah : « doubler cette page avec la
 * version de décembre comme si c'était terminé, avec des avis, des votes par
 * pays fictifs ») : les faux projets programmés, présentés comme un mois fini.
 * Leurs titres, images et prénoms sont ceux de la base ; notes, votes, avis et
 * pays viennent de SLATE_EXEMPLE — rien n'est écrit nulle part. Pour
 * l'administration seule. null : pas de faux projets programmés.
 */
export async function palmaresDEssai(enTete: string[] = []): Promise<Slate | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const dimanche = await dimancheEnCours(admin);
  if (!dimanche) return null;
  const montre = (await moisEnAvance(admin, dimanche)) ?? moisDe(dimanche);
  const source = await slateDuMois(montre, { enDirect: true, aVenir: true, sansVoile: true });
  if (!source || source.lignes.length === 0) return null;
  // Les projets nommés d'abord (ceux de la maquette), puis l'ordre des semaines.
  const rang = (l: LigneSlate) => (enTete.includes(l.projetId) ? enTete.indexOf(l.projetId) : enTete.length);
  const lignes = [...source.lignes].sort((x, y) => rang(x) - rang(y) || x.semaine.localeCompare(y.semaine)).slice(0, SLATE_EXEMPLE.lignes.length);
  return {
    mois: MOIS_ESSAI,
    moisFinis: [MOIS_ESSAI],
    enDirect: false,
    // Le mois que montre le Menu : la flèche de droite y ramène.
    moisEnCours: montre,
    lignes: lignes.map((l, i) => {
      const exemple = SLATE_EXEMPLE.lignes[i];
      return {
        ...l,
        titre: TITRES_ESSAI[i] ?? l.titre,
        semaine: `${MOIS_ESSAI}-${String(6 + 7 * i).padStart(2, "0")}`,
        note: exemple.note,
        votes: exemple.votes,
        avis: exemple.avis,
        pays: exemple.pays,
        film: l.film ?? exemple.film,
        aFilm: true,
        etat: null,
      };
    }),
  };
}
