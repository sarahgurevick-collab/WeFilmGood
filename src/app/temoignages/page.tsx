import { redirect } from "next/navigation";
import formStyles from "@/components/form.module.css";
import PageShell from "@/components/PageShell";
import { createClient } from "@/lib/supabase/server";
import { proposerTemoignage } from "./actions";
import { TEXTES } from "./textes";

/**
 * L'onglet « Témoignages » du Menu (01/12/2026, Sarah) : il ne montre plus
 * la sphère — elle est sur l'accueil — mais sert à rédiger son témoignage.
 * Rien n'est publié avant la validation de Sarah (/admin/temoignages). Un
 * membre n'a qu'un témoignage : s'il en a déjà un, il peut le remplacer.
 * Avant : la sphère des témoignages (étiquette temoignages-avant-redaction).
 */
export default async function TemoignagesPage({ searchParams }: { searchParams: Promise<{ envoye?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/temoignages");

  const [{ data: profil }, { data: propose }] = await Promise.all([
    supabase.from("profiles").select("testimonial, testimonial_is_public").eq("id", user.id).maybeSingle(),
    supabase.from("temoignages_proposes").select("texte, statut").eq("profile_id", user.id).maybeSingle(),
  ]);
  const enLigne = profil?.testimonial_is_public && profil.testimonial?.trim() ? profil.testimonial.trim() : null;
  const enAttente = propose?.statut === "a_valider" ? propose.texte : null;
  const dejaUn = !!enLigne || !!enAttente;

  return (
    <PageShell eyebrow="WeFilmGood" title={TEXTES.titre} enTeteAnime connecte>
      <div style={{ maxWidth: 640 }}>
        {sp.envoye === "1" && <p className={formStyles.accroche}>{TEXTES.envoye}</p>}

        {enLigne && (
          <section style={{ marginBottom: 28 }}>
            <p className={formStyles.hint} style={{ fontWeight: 700 }}>
              {TEXTES.enLigne}
            </p>
            <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{enLigne}</p>
          </section>
        )}

        <form action={proposerTemoignage} className={formStyles.form}>
          <label className={formStyles.field}>
            <span>{enLigne ? TEXTES.champRemplacer : TEXTES.champ}</span>
            <textarea name="texte" rows={8} maxLength={2000} required defaultValue={enAttente ?? ""} />
          </label>
          {enAttente && <p className={formStyles.hint}>{TEXTES.enAttente}</p>}
          <p className={formStyles.hint}>{enLigne ? TEXTES.aideRemplacer : TEXTES.aide}</p>
          <button type="submit" className={formStyles.submit}>
            {dejaUn ? TEXTES.remplacer : TEXTES.envoyer}
          </button>
        </form>
      </div>
    </PageShell>
  );
}
