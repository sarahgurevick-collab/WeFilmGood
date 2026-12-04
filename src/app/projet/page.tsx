import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import profilStyles from "@/app/profil/profil.module.css";
import { createClient } from "@/lib/supabase/server";
import entete from "@/app/mes-projets/page.module.css";
import s from "@/app/mes-projets/fiche.module.css";
import BoutonCreerFiche from "./BoutonCreerFiche";
import { FORMATS } from "./ChampsFiche";
import { createProject } from "./actions";

/**
 * Une nouvelle fiche (04/12/2026, Sarah : « Oui, fais-le ») : la même page
 * blanche que « Mes projets », réduite au chapeau — titre, format, genre,
 * tagline. « Créer ma fiche projet » crée le projet et ouvre « Mes
 * projets », où tout le reste se remplit sur place (image, mots-clés,
 * scénario, personnages…). L'ancien formulaire en trois blocs ne sert plus
 * à la création. Retour : étiquette nouvelle-fiche-avant-page-blanche.
 */
export default async function NouvelleFichePage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string }>;
}) {
  const { erreur } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/projet");

  const { data: genres } = await supabase
    .from("genres")
    .select("slug, label_fr")
    .order("position", { ascending: true })
    .returns<{ slug: string; label_fr: string }[]>();

  return (
    <PageShell nav="deposer" connecte theme="clair" barreSombre>
      <div className={entete.entete}>
        <h1 className={profilStyles.titre}>Nouvelle fiche projet</h1>
      </div>
      <form className={s.fiche} action={createProject}>
        {/* Le chemin de la page blanche : pas de fiction/documentaire ni de
            technique ici (la roue des mots-clés les demande), et l'arrivée
            se fait sur « Mes projets ». */}
        <input type="hidden" name="retour" value="mes-projets" />
        {erreur && <p className={formStyles.error}>{erreur}</p>}
        <section className={s.chapeau}>
          <p className={profilStyles.afficheSurtitre}>Ce que voit un talent connecté</p>
          <div className={s.textes} style={{ marginTop: 16 }}>
            <div className={s.rang}>
              <input
                className={s.titre}
                type="text"
                name="title"
                aria-label="Titre du projet"
                placeholder="Titre du projet"
                required
                autoFocus
              />
            </div>
            <div className={s.ovales}>
              <select className={`${s.ovale} ${s.ovaleFormat}`} name="format" aria-label="Format" defaultValue="" required>
                <option value="" disabled>
                  Choisir un format
                </option>
                {FORMATS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
              <select className={`${s.ovale} ${s.ovaleGenre}`} name="genre_slug" aria-label="Genre" defaultValue="" required>
                <option value="" disabled>
                  + genre
                </option>
                {(genres ?? []).map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {g.label_fr}
                  </option>
                ))}
              </select>
            </div>
            <div className={s.rang}>
              <textarea
                className={s.tagline}
                name="tagline"
                aria-label="Tagline"
                placeholder="+ votre tagline"
                rows={2}
                maxLength={300}
                required
              />
            </div>
          </div>
        </section>
        <div style={{ marginTop: 18 }}>
          <BoutonCreerFiche />
        </div>
      </form>
    </PageShell>
  );
}
