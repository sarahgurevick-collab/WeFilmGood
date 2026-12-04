import formStyles from "@/components/form.module.css";
import profilStyles from "@/app/profil/profil.module.css";
import { chargerProjetAModifier } from "@/app/projet/blocs";
import { signerImages } from "@/app/projet/[id]/fichiers";
import { enregistrerDocuments } from "@/app/projet/[id]/documents/actions";
import ImagePresentation from "@/app/projet/[id]/documents/ImagePresentation";

/**
 * Le cadrage de l'image de présentation dans sa ligne de « Mes projets »
 * (04/12/2026). L'outil, les textes et l'action sont ceux du bloc
 * « Documents » ; les champs cachés « retour » et « ligne » ramènent ici.
 */
export default async function ImageEnLigne({
  projectId,
  erreur,
  enregistre,
}: {
  projectId: string;
  erreur?: string;
  enregistre?: boolean;
}) {
  const { supabase } = await chargerProjetAModifier(projectId, "documents");
  const { data: fichiers } = await supabase
    .from("project_files")
    .select("kind, storage_path")
    .eq("project_id", projectId)
    .in("kind", ["vignette", "vignette_origine"])
    .order("uploaded_at", { ascending: true })
    .returns<{ kind: string; storage_path: string }[]>();
  const vignette = (fichiers ?? []).filter((f) => f.kind === "vignette").at(-1) ?? null;
  // L'image complète, pour pouvoir la repositionner : l'origine si elle existe.
  const aPositionner = (fichiers ?? []).filter((f) => f.kind === "vignette_origine").at(-1) ?? vignette;
  const urls = await signerImages(supabase, [aPositionner?.storage_path]);

  return (
    <form className={formStyles.form} action={enregistrerDocuments} encType="multipart/form-data">
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="retour" value="mes-projets" />
      <input type="hidden" name="ligne" value="image" />
      {erreur && <p className={formStyles.error}>{erreur}</p>}
      {enregistre && <p className={profilStyles.ok}>Documents enregistrés.</p>}
      <p className={formStyles.hint}>
        C&apos;est elle qui représente votre projet dans les Galaxies, et en haut de votre
        fiche. Format 16/9 (paysage), JPG, PNG, WebP ou AVIF. N&apos;y faites figurer ni votre nom ni le
        titre.
      </p>
      <ImagePresentation
        urlActuelle={aPositionner ? (urls.get(aPositionner.storage_path) ?? null) : null}
        accept="image/jpeg,image/png,image/webp,image/avif"
        aUneImage={!!vignette}
      />
      <div>
        <button type="submit" className={formStyles.submit}>
          Enregistrer
        </button>
      </div>
    </form>
  );
}
