import { metiersCourts } from "@/lib/lettre-metier";
import type { SupabaseClient } from "@supabase/supabase-js";
import PageShell from "@/components/PageShell";
import { filmsCitesReconnus } from "@/lib/affiches-films";
import { clientCartes } from "@/lib/supabase/admin";
import { sexeEtAge } from "@/lib/acces-fiches";
import type { MembreEquipe, PersonnageCadre } from "./CadreEquipe";
import { autresProjetsDuPorteur } from "./autres-projets";
import { ContenuCouverture } from "./CouvertureProjet";
import { signerImages } from "./fichiers";
import { ordonnerPersonnages } from "./ordre-personnages";
import TambourProjet from "./TambourProjet";

/**
 * La page d'un projet que le membre ne peut pas ouvrir sans adhésion
 * (15/11, Sarah : « comme sur WFG 1 »).
 *
 * Depuis le 07/12 (Sarah : « cela ne donne pas trop envie »), c'est la
 * même scène que la fiche ouverte — titre, tagline et rouleau — mais
 * verrouillée, ligne par ligne :
 *   - titre et tagline : visibles (« pour lancer WFG il vaut mieux laisser
 *     le titre et la tagline », risque jugé très faible, à tester) ;
 *   - logline : un faux texte flouté, de la longueur de la vraie ;
 *   - StoryPitch : l'image du projet floutée et un bouton lecture, sans vidéo ;
 *   - personnages : l'orbite, portraits et noms ; la fiche s'ouvre, la
 *     biographie en faux flou ;
 *   - équipe : photos floutées par le serveur et métiers, jamais de nom ni
 *     de contact ;
 *   - moodboard et inspirations : ouverts (« il donne envie »).
 * Le serveur lit avec sa clé et n'envoie au navigateur que cela : ni la
 * logline, ni les biographies, ni l'adresse de la vidéo, ni les noms de
 * l'équipe ne quittent le serveur.
 *
 * « Ouvrir avec ☀ N » s'il reste des soleils achetés, sinon « Packs
 * soleils ☀ 0 » (06/12). Pas de bouton vers l'adhésion (Sarah : « S'il n'a
 * pas adhéré c'est qu'il ne le souhaite pas. Propose un pack »).
 */
export default async function FicheFermee({
  supabase,
  projetId,
}: {
  supabase: SupabaseClient;
  projetId: string;
}) {
  // Toujours filtrer is_public soi-même : avec cette clé, la base ne le fait plus.
  const lecteur = clientCartes(supabase);
  const { data: carte } = await lecteur
    .from("projects")
    .select("title, tagline, bandeau, logline, synopsis, owner_id, files:project_files(storage_path, kind, uploaded_at)")
    .eq("id", projetId)
    .eq("is_public", true)
    .maybeSingle<{
      title: string | null;
      tagline: string | null;
      bandeau: string | null;
      logline: string | null;
      synopsis: string | null;
      owner_id: string;
      files: { storage_path: string; kind: string; uploaded_at: string | null }[] | null;
    }>();

  // Des soleils achetés (Pack Soleils, 16/11) ouvrent le projet, même sans adhésion.
  const { data: restants } = await supabase.rpc("soleils_pack_restants");
  const nombre = (restants as number | null) ?? 0;

  const [{ data: persos }, { data: video }, { data: coAuteurs }, { data: cites }] = carte
    ? await Promise.all([
        lecteur
          .from("characters")
          .select("id, name, actor_name, photo_path, photo_x, photo_y, character_type, gender, age_range, biography, legacy_id, created_at")
          .eq("project_id", projetId)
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
        lecteur
          .from("project_videopitchs")
          .select("videopitch_fr, videopitch_en")
          .eq("project_id", projetId)
          .maybeSingle<{ videopitch_fr: string | null; videopitch_en: string | null }>(),
        lecteur
          .from("project_co_authors")
          .select("profile_id, role:roles(label_fr)")
          .eq("project_id", projetId)
          .eq("status", "accepte")
          .returns<{ profile_id: string | null; role: { label_fr: string } | null }[]>(),
        lecteur
          .from("projet_films_proches")
          .select("titre, film_id")
          .eq("project_id", projetId)
          .order("created_at")
          .returns<{ titre: string; film_id: number | null }[]>(),
      ])
    : [{ data: null }, { data: null }, { data: null }, { data: null }];

  // L'équipe : le porteur et les talents rattachés. Du profil, le serveur ne
  // garde que « a une photo » et le premier métier ; le nom ne sort pas.
  const idsEquipe = carte ? [carte.owner_id, ...(coAuteurs ?? []).map((c) => c.profile_id).filter((x): x is string => Boolean(x))] : [];
  const [{ data: profils }, { data: metiers }, { data: films }] = await Promise.all([
    idsEquipe.length
      ? lecteur.from("profiles").select("id, avatar_url, display_name, full_name").in("id", idsEquipe).returns<
          { id: string; avatar_url: string | null; display_name: string | null; full_name: string | null }[]
        >()
      : Promise.resolve({ data: [] }),
    carte
      ? lecteur
          .from("profile_roles")
          .select("role:roles(label_fr, position)")
          .eq("profile_id", carte.owner_id)
          .returns<{ role: { label_fr: string; position: number | null } | null }[]>()
      : Promise.resolve({ data: [] }),
    (cites ?? []).some((c) => c.film_id)
      ? lecteur
          .from("films_cnc")
          .select("id, annee_sortie, annee_agrement, realisateur")
          .in("id", (cites ?? []).map((c) => c.film_id).filter((x): x is number => x != null))
          .returns<{ id: number; annee_sortie: number | null; annee_agrement: number | null; realisateur: string | null }[]>()
      : Promise.resolve({ data: [] }),
  ]);
  const profil = new Map((profils ?? []).map((p) => [p.id, p]));
  const metierDuPorteur =
    // Tous ses métiers, dans l'ordre de la liste (08/12, Sarah) : un auteur
    // réalisateur doit se voir comme tel.
    [...(metiers ?? [])]
      .sort((a, b) => (a.role?.position ?? 999) - (b.role?.position ?? 999))
      .map((m) => m.role?.label_fr)
      .filter(Boolean)
      .slice(0, 4)
      .join(" · ") || null;
  const membre = (id: string, metier: string | null): MembreEquipe => ({
    cle: id,
    profileId: id,
    // Le métier à la place du nom : c'est lui qui s'écrit sous le rond.
    nom: metier ?? "",
    role: null,
    enAttente: null,
    photo: profil.get(id)?.avatar_url ? `/api/talents/photo?id=${id}` : null,
    deplie: true,
  });
  const equipe: MembreEquipe[] = carte
    ? [
        membre(carte.owner_id, metierDuPorteur ? metiersCourts(metierDuPorteur) : null),
        ...(coAuteurs ?? [])
          .filter((c) => {
            // Comme sur la fiche ouverte : un talent sans nom (profil vide repris de WFG 1) ne compte pas.
            const p = c.profile_id ? profil.get(c.profile_id) : undefined;
            return Boolean(p && (p.display_name?.trim() || p.full_name?.trim()));
          })
          .map((c) => membre(c.profile_id as string, c.role?.label_fr ?? null)),
      ]
    : [];

  const fichiers = [...(carte?.files ?? [])].sort((a, b) => (a.uploaded_at ?? "").localeCompare(b.uploaded_at ?? ""));
  const vignette = fichiers.filter((f) => f.kind === "vignette").at(-1)?.storage_path;
  const moodboard = fichiers.filter((f) => f.kind === "moodboard").map((f) => f.storage_path);
  const ordonnes = ordonnerPersonnages(persos ?? []);
  // Le stockage est fermé aux non-adhérents : c'est le serveur qui signe, pour une heure.
  const urls = await signerImages(lecteur, [vignette, ...moodboard, ...ordonnes.map((c) => c.photo_path)]);

  const personnages: PersonnageCadre[] = ordonnes.map((c) => ({
    id: c.id,
    nom: c.name,
    portrait: c.photo_path ? (urls.get(c.photo_path) ?? null) : null,
    cadrage: `${c.photo_x ?? 50}% ${c.photo_y ?? 20}%`,
    principal: c.character_type === "principal",
    infos: sexeEtAge(c.gender, c.age_range),
    // La biographie reste sur le serveur.
    bio: null,
  }));
  const reconnus = (cites ?? []).length ? await filmsCitesReconnus(lecteur, projetId) : [];
  const parFilm = new Map((films ?? []).map((f) => [f.id, f]));
  const inspirations = (cites ?? []).map((c) => {
    const f = c.film_id != null ? parFilm.get(c.film_id) : undefined;
    const n = reconnus.findIndex((r) => r.titre === c.titre && r.filmId != null);
    return {
      titre: c.titre,
      annee: f?.annee_sortie ?? f?.annee_agrement ?? null,
      realisateur: f?.realisateur ?? null,
      affiche: n >= 0 ? `/api/films/affiche-inspiration?projet=${projetId}&n=${n}` : null,
    };
  });

  const soleil = { gravity: nombre > 0 ? ({ etat: "pack", restants: nombre } as const) : ({ etat: "sans_adhesion" } as const), nombre };
  const bouton = <ContenuCouverture projetId={projetId} soleil={soleil} adherent={false} favori={null} />;

  return (
    <PageShell nav="pitchotheque" connecte>
      <TambourProjet
        image={vignette ? (urls.get(vignette) ?? null) : null}
        titre={carte?.title ?? ""}
        titreBrut={carte?.title ?? ""}
        tagline={carte?.tagline}
        bandeau={carte?.bandeau}
        extras={bouton}
        ferme={{
          // La longueur seule : de quoi dessiner un faux texte de la bonne taille.
          logline: (carte?.logline?.length ?? 0) + (carte?.synopsis?.length ?? 0),
          // L'avis WeFilmGood d'un projet labellisé : sa longueur seulement.
          avis: carte ? (((await supabase.rpc("avis_wfg_projet", { p_project_id: projetId })).data as string | null) ?? "").length : 0,
          video: Boolean(video?.videopitch_fr || video?.videopitch_en),
          bouton,
        }}
        logline={null}
        synopsis={null}
        avis={null}
        personnages={personnages}
        equipe={equipe}
        porteur={carte?.owner_id ?? ""}
        moodboard={moodboard.map((m) => urls.get(m)).filter((u): u is string => Boolean(u))}
        inspirations={inspirations}
        autresProjets={carte ? await autresProjetsDuPorteur(lecteur, carte.owner_id, projetId) : []}
      />
    </PageShell>
  );
}
