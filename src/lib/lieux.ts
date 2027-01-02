import { positionDeVille } from "@/lib/villes";
import type { SupabaseClient } from "@supabase/supabase-js";
import { signerImages } from "@/app/projet/[id]/fichiers";
import { clientProfils } from "@/lib/supabase/admin";

/**
 * Les lieux de tournage proposés aux auteurs (01/01/2027, Sarah, migration
 * 0530). « Chacun dépose » son lieu, le propose à un projet, et « pour que
 * la proposition s'affiche, l'auteur doit la valider ».
 */
export type Lieu = {
  id: string;
  ownerId: string;
  nom: string;
  ville: string;
  /** Latitude et longitude de la ville, pour l'épingle du globe ; null si la ville n'est pas dans la liste. */
  position: [number, number] | null;
  description: string | null;
  /** « Partenaire privé », « Région », « CinéFan » ou « Talent ». */
  badge: string;
  origine: "membre" | "partenaire" | "region";
  /** Le nom du partenaire ou de la Région, sinon le prénom du déposant. */
  proposePar: string | null;
  siteWeb: string | null;
  photo: string | null;
};

type Ligne = {
  id: string;
  owner_id: string;
  nom: string;
  ville: string;
  description: string | null;
  origine: "membre" | "partenaire" | "region";
  propose_par: string | null;
  site_web: string | null;
  photo_path: string | null;
};

export const COLONNES_LIEU = "id, owner_id, nom, ville, description, origine, propose_par, site_web, photo_path";

/** Habille des lignes de la table : photo signée, badge, prénom seul du déposant. */
export async function habillerLieux(supabase: SupabaseClient, lignes: Ligne[]): Promise<Lieu[]> {
  if (lignes.length === 0) return [];
  const [urls, { data: profils }] = await Promise.all([
    signerImages(supabase, lignes.map((l) => l.photo_path)),
    clientProfils(supabase)
      .from("profiles")
      .select("id, first_name, category")
      .in("id", [...new Set(lignes.map((l) => l.owner_id))])
      .returns<{ id: string; first_name: string | null; category: string | null }[]>(),
  ]);
  const profil = new Map((profils ?? []).map((p) => [p.id, p]));
  return lignes.map((l) => {
    const p = profil.get(l.owner_id);
    return {
      id: l.id,
      ownerId: l.owner_id,
      nom: l.nom,
      ville: l.ville,
      position: positionDeVille(l.ville),
      description: l.description,
      origine: l.origine,
      badge:
        l.origine === "partenaire"
          ? "Partenaire privé"
          : l.origine === "region"
            ? "Région"
            : p?.category === "cinephile"
              ? "CinéFan"
              : "Talent",
      proposePar: l.propose_par ?? p?.first_name ?? null,
      siteWeb: l.site_web,
      photo: l.photo_path ? (urls.get(l.photo_path) ?? null) : null,
    };
  });
}

export type Proposition = { id: string; statut: "propose" | "valide" | "refuse"; lieu: Lieu };

/** Les propositions faites à un projet, dans les statuts demandés, avec leur lieu. */
export async function propositionsDuProjet(
  supabase: SupabaseClient,
  projectId: string,
  statuts: ("propose" | "valide" | "refuse")[],
): Promise<Proposition[]> {
  const { data } = await supabase
    .from("lieu_propositions")
    .select(`id, statut, lieu:lieux(${COLONNES_LIEU})`)
    .eq("project_id", projectId)
    .in("statut", statuts)
    .order("created_at")
    .returns<{ id: string; statut: Proposition["statut"]; lieu: Ligne | null }[]>();
  const avecLieu = (data ?? []).filter((d) => d.lieu);
  const lieux = await habillerLieux(supabase, avecLieu.map((d) => d.lieu!));
  return avecLieu.map((d, k) => ({ id: d.id, statut: d.statut, lieu: lieux[k] }));
}
