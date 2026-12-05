import Link from "next/link";
import formStyles from "@/components/form.module.css";
import VideopitchLecteur from "@/components/VideopitchLecteur";
import { chargerProjetAModifier } from "@/app/projet/blocs";
import { basculerAutorisationStoryPitch } from "@/app/projet/[id]/documents/actions";
import EnvoiVideopitch, { type DepotAffiche } from "@/app/projet/[id]/documents/EnvoiVideopitch";

/**
 * Le StoryPitch dans sa ligne de « Mes projets » (04/12/2026) : mêmes
 * textes, même outil d'envoi et mêmes conditions que le bloc « Documents »
 * (lecture payée en cours, adhésion, administration ou autorisation).
 * Tant que les deux écrans existent, une règle changée là-bas se change ici.
 */
export default async function StoryPitchEnLigne({ projectId }: { projectId: string }) {
  const id = projectId;
  const { supabase, projet } = await chargerProjetAModifier(id, "documents");
  const [{ data: enLigne }, { data: depots }, { data: adherent }, { data: estAdmin }, { data: autorisation }, { data: enCoursLe }, { count: images }] =
    await Promise.all([
      supabase.from("project_videopitchs").select("videopitch_fr, videopitch_en").eq("project_id", id).maybeSingle(),
      supabase
        .from("videopitch_depots")
        .select("id, langue, etat, nom_origine, motif_refus, cree_le")
        .eq("project_id", id)
        .eq("genre", "videopitch")
        .order("cree_le", { ascending: false })
        .returns<DepotAffiche[]>(),
      supabase.rpc("a_une_adhesion_active", { p_profile_id: projet.owner_id }),
      supabase.rpc("is_admin"),
      supabase.from("storypitch_autorises").select("project_id").eq("project_id", id).maybeSingle(),
      supabase.rpc("lecture_demande_en_cours", { p_project_id: id }),
      supabase.from("project_files").select("id", { count: "exact", head: true }).eq("project_id", id).eq("kind", "vignette"),
    ]);
  const peutDeposer = !!enCoursLe || adherent === true || estAdmin === true || !!autorisation;
  const dernierParLangue = (["fr", "en"] as const)
    .map((l) => (depots ?? []).find((d) => d.langue === l))
    .filter((d): d is DepotAffiche => Boolean(d));

  return (
    <>
      <p className={formStyles.hint}>
        Deux minutes face caméra pour donner envie de lire ton scénario. Une fois validée par
        l&apos;équipe, ta vidéo s&apos;affiche sur ta fiche projet, pour les membres
        autorisés à la voir.
      </p>
      {(enLigne?.videopitch_fr || enLigne?.videopitch_en) && (
        <div style={{ maxWidth: 640 }}>
          <VideopitchLecteur fr={enLigne.videopitch_fr ?? null} en={enLigne.videopitch_en ?? null} titre={projet.title} />
        </div>
      )}
      {peutDeposer ? (
        <EnvoiVideopitch
          projectId={id}
          enLigne={{ fr: !!enLigne?.videopitch_fr, en: !!enLigne?.videopitch_en }}
          depots={dernierParLangue}
          sansImage={!images && estAdmin !== true}
        />
      ) : (
        <p className={formStyles.hint}>
          L&apos;envoi d&apos;un StoryPitch est compris dans les 60 € de la lecture, et dans
          l&apos;adhésion. <Link href="/adhesion">Adhérer</Link>
        </p>
      )}
      {estAdmin === true && (
        <form action={basculerAutorisationStoryPitch}>
          <input type="hidden" name="project_id" value={id} />
          <input type="hidden" name="retour" value="mes-projets" />
          <input type="hidden" name="autoriser" value={autorisation ? "non" : "oui"} />
          <button type="submit" className={formStyles.submit}>
            {autorisation
              ? "Admin : retirer l'accès au dépôt de StoryPitch"
              : "Admin : ouvrir le dépôt de StoryPitch à ce projet"}
          </button>
        </form>
      )}
    </>
  );
}
