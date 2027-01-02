import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { filmsCitesReconnus } from "@/lib/affiches-films";
import { moisDe, moisFini } from "@/lib/cinecrush-mois";
import { CINECRUSH_OUVERT, IMAGES_STORYPITCH_ESSAI, PREMIER_MOIS_SLATE, PROJET_ESSAI_CINECRUSH } from "@/lib/cinecrush-ouvert";
import { PROCHAINS_VISIBLES, moisEnAvance } from "@/lib/cinecrush-slate";
import { cheminDeLaPhoto, lirePhoto } from "@/lib/photo";
import { createAdminClient } from "@/lib/supabase/admin";
import { ordonnerPersonnages } from "@/app/projet/[id]/ordre-personnages";

/**
 * La page CinéCrush du visiteur sans compte (29/12/2026, Sarah : « voir
 * l'écran vidéo flouté ? Tout le reste peut être visible, sauf les visages
 * des comédiens, floutés eux aussi. Cela motive à se créer un compte »).
 *
 * Le visiteur n'a aucun droit dans la base : c'est le serveur qui lit, par la
 * clé de service, et il ne rend QUE ce que la page montre — le titre, la
 * tagline, le prénom de l'auteur, les personnages (sans le nom du comédien),
 * les films d'inspiration, le titre du long métrage et les avis publiés,
 * signés d'un prénom. Ni vidéo, ni photo nette : les images floues sont
 * fabriquées ici, la page ne reçoit jamais l'original.
 *
 * Avant le lancement, seul le faux projet d'essai se montre ainsi.
 */

export type VitrineCinecrush = {
  id: string;
  semaine: string;
  finMs: number;
  titre: string;
  tagline: string | null;
  prenomAuteur: string | null;
  /** L'auteur a une photo : elle se montre floutée. */
  photoAuteur: boolean;
  film: { titre: string; realisateur: string | null; annee: number | null } | null;
  personnages: { id: string; nom: string; type: string | null; genre: string | null; age: string | null; photo: boolean; cadrage: string }[];
  films: { titre: string; annee: number | null; realisateur: string | null; n: number | null }[];
  avis: AvisVitrine[];
  totalAvis: number;
};

export type AvisVitrine = {
  id: string;
  prenom: string | null;
  deLAuteur: boolean;
  contenu: string;
  creeLe: string;
  reponses: AvisVitrine[];
};

/** Le nombre d'avis montrés au visiteur. */
const AVIS_MONTRES = 20;

type Ligne = { id: string; semaine: string; project_id: string; film_id: number | null };

/** La ligne du CinéCrush de la semaine que le visiteur a le droit de voir. */
async function ligneDeLaSemaine(): Promise<{ ligne: Ligne; finMs: number } | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const [{ data: dimanche }, { data: fin }] = await Promise.all([
    admin.rpc("dimanche_de_la_semaine"),
    admin.rpc("cinecrush_fin_de_semaine"),
  ]);
  if (typeof dimanche !== "string") return null;
  const { data: ligne } = await admin
    .from("cinecrush")
    .select("id, semaine, project_id, film_id")
    .eq("semaine", dimanche)
    .maybeSingle<Ligne>();
  if (!ligne) return null;
  // Avant le premier vrai mois, la semaine est celle d'un faux projet : elle se montre (02/01/2027).
  if (!CINECRUSH_OUVERT && ligne.project_id !== PROJET_ESSAI_CINECRUSH && ligne.semaine.slice(0, 7) >= PREMIER_MOIS_SLATE) return null;
  return { ligne, finMs: typeof fin === "string" ? Date.parse(fin) : Date.now() };
}

const prenomDe = (p: { first_name: string | null; full_name: string | null } | undefined) =>
  p?.first_name?.trim() || p?.full_name?.trim().split(/\s+/)[0] || null;

export async function vitrineDeLaSemaine(): Promise<VitrineCinecrush | null> {
  const trouve = await ligneDeLaSemaine();
  const admin = createAdminClient();
  if (!trouve || !admin) return null;
  const { ligne, finMs } = trouve;

  const [{ data: projet }, { data: persos }, { data: cites }, reconnus, { data: film }, { data: avisBruts }] = await Promise.all([
    admin.from("projects").select("title, tagline, owner_id").eq("id", ligne.project_id).maybeSingle<{ title: string; tagline: string | null; owner_id: string }>(),
    admin
      .from("characters")
      .select("id, name, actor_name, photo_path, photo_x, photo_y, character_type, gender, age_range, biography, legacy_id, created_at")
      .eq("project_id", ligne.project_id)
      .returns<
        {
          id: string;
          name: string;
          actor_name: string | null;
          photo_path: string | null;
          photo_x: number | null;
          photo_y: number | null;
          character_type: string | null;
          gender: string | null;
          age_range: string | null;
          biography: string | null;
          legacy_id: number | null;
          created_at: string | null;
        }[]
      >(),
    admin
      .from("projet_films_proches")
      .select("titre, film:films_cnc(annee_sortie, annee_agrement, realisateur)")
      .eq("project_id", ligne.project_id)
      .order("created_at")
      .returns<{ titre: string; film: { annee_sortie: number | null; annee_agrement: number | null; realisateur: string | null } | null }[]>(),
    filmsCitesReconnus(admin, ligne.project_id),
    ligne.film_id
      ? admin
          .from("films_cnc")
          .select("titre, titre_affiche, realisateur, annee_sortie, annee_agrement")
          .eq("id", ligne.film_id)
          .maybeSingle<{ titre: string; titre_affiche: string | null; realisateur: string | null; annee_sortie: number | null; annee_agrement: number | null }>()
      : Promise.resolve({ data: null }),
    admin
      .from("cinecrush_commentaires")
      .select("id, parent_id, auteur_id, contenu, cree_le")
      .eq("cinecrush_id", ligne.id)
      .eq("statut", "publie")
      .order("cree_le", { ascending: true })
      .returns<{ id: string; parent_id: string | null; auteur_id: string; contenu: string; cree_le: string }[]>(),
  ]);
  if (!projet) return null;

  // Les avis : les plus appréciés d'abord, comme pour les membres.
  const tous = avisBruts ?? [];
  const { data: pouces } = tous.length
    ? await admin.from("cinecrush_pouces").select("commentaire_id").in("commentaire_id", tous.map((a) => a.id)).returns<{ commentaire_id: string }[]>()
    : { data: [] as { commentaire_id: string }[] };
  const nbPouces = new Map<string, number>();
  for (const p of pouces ?? []) nbPouces.set(p.commentaire_id, (nbPouces.get(p.commentaire_id) ?? 0) + 1);
  const racines = tous
    .filter((a) => !a.parent_id)
    .sort((x, y) => (nbPouces.get(y.id) ?? 0) - (nbPouces.get(x.id) ?? 0) || y.cree_le.localeCompare(x.cree_le))
    .slice(0, AVIS_MONTRES);
  const montres = new Set(racines.map((a) => a.id));
  const reponses = tous.filter((a) => a.parent_id && montres.has(a.parent_id));

  // Le pro comme le CinéFan : on ne voit que le prénom (27/12, Sarah).
  const ids = [...new Set([projet.owner_id, ...racines.map((a) => a.auteur_id), ...reponses.map((a) => a.auteur_id)])];
  const { data: profils } = await admin.from("profiles").select("id, first_name, full_name, avatar_url").in("id", ids);
  const profilDe = new Map(((profils ?? []) as { id: string; first_name: string | null; full_name: string | null; avatar_url: string | null }[]).map((p) => [p.id, p]));
  const enAvis = (a: (typeof tous)[number]): AvisVitrine => ({
    id: a.id,
    prenom: prenomDe(profilDe.get(a.auteur_id)),
    deLAuteur: a.auteur_id === projet.owner_id,
    contenu: a.contenu,
    creeLe: a.cree_le,
    reponses: reponses.filter((r) => r.parent_id === a.id).map(enAvis),
  });

  return {
    id: ligne.id,
    semaine: ligne.semaine,
    finMs,
    titre: projet.title,
    tagline: projet.tagline,
    prenomAuteur: prenomDe(profilDe.get(projet.owner_id)),
    photoAuteur: Boolean(cheminDeLaPhoto(profilDe.get(projet.owner_id)?.avatar_url)),
    film: film
      ? { titre: film.titre_affiche || film.titre, realisateur: film.realisateur, annee: film.annee_sortie ?? film.annee_agrement }
      : null,
    personnages: ordonnerPersonnages(persos ?? []).map((c) => ({
      id: c.id,
      nom: c.name,
      type: c.character_type,
      genre: c.gender,
      age: c.age_range,
      photo: Boolean(c.photo_path),
      cadrage: `${c.photo_x ?? 50}% ${c.photo_y ?? 50}%`,
    })),
    films: (cites ?? []).map((c) => {
      const n = reconnus.findIndex((r) => r.titre === c.titre && r.filmId != null);
      return {
        titre: c.titre,
        annee: c.film?.annee_sortie ?? c.film?.annee_agrement ?? null,
        realisateur: c.film?.realisateur ?? null,
        n: n >= 0 ? n : null,
      };
    }),
    avis: racines.map(enAvis),
    totalAvis: tous.length,
  };
}

// ---------- Les images du visiteur ----------

const DOSSIER = path.join(homedir(), "cache", "cinecrush-vitrine");

/** Une image rendue méconnaissable : réduite à quelques points, floutée, puis agrandie. */
async function flouter(original: Buffer, largeur: number, hauteur: number, points = 32): Promise<Buffer> {
  const petit = await sharp(original).rotate().resize(points, Math.round((points * hauteur) / largeur), { fit: "cover" }).blur(1.2).toBuffer();
  return sharp(petit).resize(largeur, hauteur, { fit: "fill", kernel: "cubic" }).blur(8).jpeg({ quality: 70 }).toBuffer();
}

async function gardee(cle: string, fabriquer: () => Promise<Buffer | null>): Promise<Buffer | null> {
  const fichier = path.join(DOSSIER, `${createHash("sha1").update(cle).digest("hex")}.jpg`);
  try {
    return await readFile(fichier);
  } catch {
    const image = await fabriquer().catch(() => null);
    if (image) {
      await mkdir(DOSSIER, { recursive: true }).catch(() => {});
      await writeFile(fichier, image).catch(() => {});
    }
    return image;
  }
}

/**
 * L'écran du StoryPitch, flouté : l'image que Vimeo donne à la vidéo, sinon
 * l'image du projet. Rien si le projet n'a ni l'une ni l'autre.
 */
export async function ecranFloute(): Promise<Buffer | null> {
  const trouve = await ligneDeLaSemaine();
  const admin = createAdminClient();
  if (!trouve || !admin) return null;
  const projet = trouve.ligne.project_id;
  const { data: pitch } = await admin
    .from("project_videopitchs")
    .select("videopitch_fr, videopitch_en")
    .eq("project_id", projet)
    .maybeSingle<{ videopitch_fr: string | null; videopitch_en: string | null }>();
  const video = pitch?.videopitch_fr || pitch?.videopitch_en || null;
  if (video) {
    const image = await gardee(`ecran3:${video}`, async () => {
      const [numero, cle] = video.split("?h=");
      if (!/^\d{6,12}$/.test(numero)) return null;
      const page = `https://vimeo.com/${numero}${cle ? `/${cle}` : ""}`;
      const fiche = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(page)}&width=640`, { signal: AbortSignal.timeout(8000) });
      if (!fiche.ok) return null;
      const adresse = ((await fiche.json()) as { thumbnail_url?: string }).thumbnail_url;
      if (!adresse || !/^https:\/\/i\.vimeocdn\.com\//.test(adresse)) return null;
      const brut = await fetch(adresse, { signal: AbortSignal.timeout(8000) });
      if (!brut.ok) return null;
      return flouter(Buffer.from(await brut.arrayBuffer()), 960, 540, 56);
    });
    if (image) return image;
  }
  const { data: fichiers } = await admin.from("project_files").select("storage_path, kind").eq("project_id", projet).eq("kind", "vignette").limit(1);
  // Un faux projet d'essai sans vidéo : son image de StoryPitch, floutée comme le reste.
  const chemin = IMAGES_STORYPITCH_ESSAI[projet] ?? (fichiers?.[0] as { storage_path: string } | undefined)?.storage_path;
  if (!chemin) return null;
  return gardee(`vignette3:${chemin}`, async () => {
    const { data } = await admin.storage.from("project-media").download(chemin);
    return data ? flouter(Buffer.from(await data.arrayBuffer()), 960, 540, 56) : null;
  });
}

/** Le visage d'un personnage du projet de la semaine, flouté. */
export async function personnageFloute(personnageId: string): Promise<Buffer | null> {
  const trouve = await ligneDeLaSemaine();
  const admin = createAdminClient();
  if (!trouve || !admin) return null;
  const { data: perso } = await admin
    .from("characters")
    .select("photo_path")
    .eq("id", personnageId)
    .eq("project_id", trouve.ligne.project_id)
    .maybeSingle<{ photo_path: string | null }>();
  const chemin = perso?.photo_path;
  if (!chemin) return null;
  return gardee(`perso3:${chemin}`, async () => {
    const { data } = await admin.storage.from("project-media").download(chemin);
    return data ? flouter(Buffer.from(await data.arrayBuffer()), 320, 320, 22) : null;
  });
}

/** Le portrait de l'auteur du projet de la semaine, flouté. */
export async function auteurFloute(): Promise<Buffer | null> {
  const trouve = await ligneDeLaSemaine();
  const admin = createAdminClient();
  if (!trouve || !admin) return null;
  const { data: projet } = await admin.from("projects").select("owner_id").eq("id", trouve.ligne.project_id).maybeSingle<{ owner_id: string }>();
  if (!projet) return null;
  const { data: profil } = await admin.from("profiles").select("avatar_url").eq("id", projet.owner_id).maybeSingle<{ avatar_url: string | null }>();
  const chemin = cheminDeLaPhoto(profil?.avatar_url);
  if (!chemin) return null;
  return gardee(`auteur3:${chemin}`, async () => {
    const origine = await lirePhoto(chemin);
    return origine ? flouter(Buffer.from(origine.donnees), 160, 160, 16) : null;
  });
}

/** Le film de la semaine et le projet, pour les affiches (nettes : des films sortis). */
export async function reperesDeLaSemaine(): Promise<{ projet: string; film: number | null } | null> {
  const trouve = await ligneDeLaSemaine();
  return trouve ? { projet: trouve.ligne.project_id, film: trouve.ligne.film_id } : null;
}

/**
 * L'image d'un projet du CinéCrush Slate, floutée pour le visiteur sans compte
 * (29/12/2026, Sarah : « Pour un talent qui n'est pas connecté, les 4 images
 * sont floutées »). Seulement pour un CinéCrush dont le mois est fini : le
 * Slate ne montre rien d'autre. Rend aussi le mois, que la route contrôle.
 */
export async function imageDuSlateFloutee(cinecrushId: string): Promise<{ image: Buffer; mois: string; projet: string } | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const [{ data: dimanche }, { data: ligne }] = await Promise.all([
    admin.rpc("dimanche_de_la_semaine"),
    admin.from("cinecrush").select("semaine, project_id").eq("id", cinecrushId).maybeSingle<{ semaine: string; project_id: string }>(),
  ]);
  if (typeof dimanche !== "string" || !ligne) return null;
  const mois = moisDe(ligne.semaine);
  // Un mois fini, ou le mois en cours jusqu'à la semaine en cours (les
  // prochains aussi si la page les montre) : jamais un mois à venir.
  // … sauf le prochain mois programmé, quand le mois en cours est vide.
  const montre =
    moisFini(mois, dimanche) ||
    (mois === moisDe(dimanche) && (PROCHAINS_VISIBLES || ligne.semaine <= dimanche)) ||
    (PROCHAINS_VISIBLES && mois === (await moisEnAvance(admin, dimanche)));
  if (!montre) return null;
  const { data: fichiers } = await admin.from("project_files").select("storage_path").eq("project_id", ligne.project_id).eq("kind", "vignette").limit(1);
  const chemin = (fichiers?.[0] as { storage_path: string } | undefined)?.storage_path;
  if (!chemin) return null;
  const image = await gardee(`slate1:${chemin}`, async () => {
    const { data } = await admin.storage.from("project-media").download(chemin);
    return data ? flouter(Buffer.from(await data.arrayBuffer()), 640, 360, 40) : null;
  });
  return image ? { image, mois, projet: ligne.project_id } : null;
}
