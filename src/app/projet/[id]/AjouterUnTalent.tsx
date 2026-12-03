import { createClient } from "@/lib/supabase/server";
import { estAdresseFictive } from "@/lib/sans-adresse";
import { inviterUnTalent } from "./actions";
import LettreInvitation from "./LettreInvitation";

/**
 * Pour le porteur (20/10/2026, Sarah) : ajouter un talent à son projet par
 * son adresse email et son métier. Le talent reçoit un lien magique et
 * accepte ; tant qu'il n'a pas répondu, il n'apparaît que dans l'équipe du
 * porteur, « Invitation envoyée ».
 *
 * Depuis le 03/12/2026, le formulaire est une lettre qui se plie en avion
 * (LettreInvitation), et le talent peut répondre à l'email : l'adresse pour
 * la réponse est déjà remplie avec celle du compte.
 */
export default async function AjouterUnTalent({ projectId }: { projectId: string }) {
  const supabase = await createClient();
  const [
    { data: metiers },
    { data: projet },
    {
      data: { user },
    },
  ] = await Promise.all([
    supabase.from("roles").select("slug, label_fr").lt("position", 90).order("position").returns<{ slug: string; label_fr: string }[]>(),
    supabase.from("projects").select("title, owner_id").eq("id", projectId).maybeSingle<{ title: string; owner_id: string }>(),
    supabase.auth.getUser(),
  ]);
  const { data: porteur } = projet
    ? await supabase
        .from("profiles")
        .select("full_name, display_name")
        .eq("id", projet.owner_id)
        .maybeSingle<{ full_name: string | null; display_name: string | null }>()
    : { data: null };
  const adresse = user?.email && !estAdresseFictive(user.email) ? user.email : "";
  return (
    <section id="equipe" style={{ margin: "32px 0" }}>
      <h2>Ajouter un talent</h2>
      <LettreInvitation
        projectId={projectId}
        titre={projet?.title ?? ""}
        porteur={porteur?.display_name?.trim() || porteur?.full_name?.trim() || null}
        adresseReponse={adresse}
        metiers={metiers ?? []}
        action={inviterUnTalent}
      />
    </section>
  );
}
