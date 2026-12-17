import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { CINECRUSH_OUVERT, projetVitrineDuJour } from "@/lib/cinecrush-ouvert";
import { photoNette } from "@/lib/photo";

export type NoeudOrbite = {
  id: string;
  nom: string;
  /** « Personnage » ou le métier du talent. */
  etiquette: string;
  image: string;
  /** Le cadrage choisi pour la photo (object-position) ; au centre sinon. */
  cadrage?: string;
  bio: string;
  /** Profil du talent ; absent pour un personnage. */
  lien?: string;
};

export type ProjetOrbite = {
  id: string;
  titre: string;
  genre: string | null;
  tagline: string;
  /** Le projet est le CinéCrush de la semaine (ou le dernier en date) : le centre l'écrit et mène à /cinecrush (0325). */
  cinecrush: boolean;
  /** CinéCrush fermé : le centre écrit « Bientôt, vote pour le CinéCrush de la semaine » et mène à la fiche (12/12, Sarah). */
  bientot?: boolean;
  personnages: NoeudOrbite[];
  equipe: NoeudOrbite[];
};

type Brut = {
  id: string;
  titre: string;
  genre: string | null;
  tagline: string;
  cinecrush?: boolean;
  personnages: { nom: string; age: string | null; photo: string; bio: string }[];
  equipe: { id: string; nom: string; role: string; avatar: string; bio: string }[];
};

/**
 * Le projet de l'orbite d'accueil : le CinéCrush de la semaine (24/11,
 * Sarah, migration 0324) ; sans CinéCrush programmé cette semaine, le
 * dernier en date. Il ne change plus d'une visite à l'autre. (Avant : un
 * projet tiré au hasard à chaque visite.)
 *
 * Passe par le client à privilèges : les projets ne sont pas lisibles
 * sans compte. À revoir avant la bascule (voir la migration 0107) : ne
 * tirer que les projets dont les auteurs ont donné leur accord.
 */
export async function chargerProjetOrbite(): Promise<ProjetOrbite | null> {
  const admin = createAdminClient();
  if (!admin) return null;

  // CinéCrush fermé (12/12, Sarah) : un des trois projets d'exemple, un par jour (14/12).
  if (!CINECRUSH_OUVERT) {
    const vitrine = await chargerProjetVitrine(admin);
    if (vitrine) return vitrine;
  }

  const { data, error } = await admin.rpc("projet_orbite");
  if (error || !data) return null;
  const brut = data as Brut;

  const chemins = brut.personnages.map((p) => p.photo);
  const { data: signees } = chemins.length
    ? await admin.storage.from("project-media").createSignedUrls(chemins, 60 * 60)
    : { data: [] };
  const url = new Map((signees ?? []).map((s) => [s.path, s.signedUrl]));

  const personnages = brut.personnages
    .map((p, i) => ({
      id: `p${i}`,
      nom: p.nom,
      etiquette: "Personnage",
      image: url.get(p.photo) ?? "",
      bio: p.bio,
    }))
    .filter((p) => p.image);

  return {
    id: brut.id,
    titre: brut.titre,
    genre: brut.genre,
    tagline: brut.tagline,
    cinecrush: brut.cinecrush === true,
    personnages,
    equipe: brut.equipe.slice(0, 4).map((m) => ({
      id: m.id,
      nom: m.nom,
      etiquette: m.role,
      image: photoNette(m.avatar) ?? "",
      bio: m.bio,
      lien: `/membres/${m.id}`,
    })),
  };
}

/**
 * Le projet d'exemple du jour, en haut de l'accueil, tant que le CinéCrush est fermé
 * (12/12/2026, Sarah : « le projet de Nicolas qui sert à faire les tuto »).
 * Tous ses personnages qui ont une photo, même à la description courte, et
 * son porteur. Rien d'un vrai projet ni d'un vrai membre.
 */
async function chargerProjetVitrine(admin: NonNullable<ReturnType<typeof createAdminClient>>): Promise<ProjetOrbite | null> {
  const vitrine = projetVitrineDuJour();
  const [{ data: projet }, { data: persos }] = await Promise.all([
    admin
      .from("projects")
      .select("id, title, tagline, owner_id, genre:genres(label_fr)")
      .eq("id", vitrine)
      .maybeSingle<{ id: string; title: string; tagline: string | null; owner_id: string; genre: { label_fr: string } | null }>(),
    admin
      .from("characters")
      .select("name, biography, photo_path, photo_x, photo_y")
      .eq("project_id", vitrine)
      .not("photo_path", "is", null)
      .order("position")
      .limit(6)
      .returns<{ name: string; biography: string | null; photo_path: string; photo_x: number | null; photo_y: number | null }[]>(),
  ]);
  if (!projet) return null;

  const [{ data: porteur }, { data: metiers }, { data: signees }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, first_name, last_name, full_name, avatar_url, bio")
      .eq("id", projet.owner_id)
      .maybeSingle<{ id: string; first_name: string | null; last_name: string | null; full_name: string | null; avatar_url: string | null; bio: string | null }>(),
    admin
      .from("profile_roles")
      .select("role:roles(label_fr, position)")
      .eq("profile_id", projet.owner_id)
      .returns<{ role: { label_fr: string; position: number } | null }[]>(),
    (persos ?? []).length
      ? admin.storage.from("project-media").createSignedUrls((persos ?? []).map((p) => p.photo_path), 60 * 60)
      : Promise.resolve({ data: [] as { path: string | null; signedUrl: string }[] }),
  ]);
  const url = new Map((signees ?? []).map((s) => [s.path, s.signedUrl]));

  const role =
    (metiers ?? [])
      .map((m) => m.role)
      .filter((r): r is { label_fr: string; position: number } => !!r)
      .sort((a, b) => a.position - b.position)
      .map((r) => r.label_fr)
      .join(" · ") || "Auteur";
  const avatar = photoNette(porteur?.avatar_url ?? null);

  return {
    id: projet.id,
    titre: projet.title,
    genre: projet.genre?.label_fr ?? null,
    tagline: projet.tagline ?? "",
    cinecrush: false,
    bientot: true,
    personnages: (persos ?? [])
      .map((p, i) => ({
        id: `p${i}`,
        nom: p.name,
        etiquette: "Personnage",
        image: url.get(p.photo_path) ?? "",
        cadrage: `${p.photo_x ?? 50}% ${p.photo_y ?? 20}%`,
        bio: (p.biography ?? "").replace(/\s+/g, " ").slice(0, 220),
      }))
      .filter((p) => p.image),
    equipe:
      porteur && avatar
        ? [
            {
              id: porteur.id,
              nom: [porteur.first_name, porteur.last_name].filter(Boolean).join(" ").trim() || porteur.full_name || "",
              etiquette: role,
              image: avatar,
              bio: (porteur.bio ?? "").replace(/\s+/g, " ").slice(0, 220),
              lien: `/membres/${porteur.id}`,
            },
          ]
        : [],
  };
}
