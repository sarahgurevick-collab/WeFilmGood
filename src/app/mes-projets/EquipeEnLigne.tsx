import { createClient } from "@/lib/supabase/server";
import AjouterUnTalent from "@/app/projet/[id]/AjouterUnTalent";
import s from "./equipe-en-ligne.module.css";

/**
 * La ligne « Mon équipe » de Mes projets (05/12/2026, Sarah : « il manque
 * une ligne équipe ») : l'équipe telle qu'elle est (les talents rattachés,
 * puis les invitations en attente, comme sur la fiche projet), et la lettre
 * en avion pour inviter un talent.
 */
export default async function EquipeEnLigne({ projectId }: { projectId: string }) {
  const supabase = await createClient();
  const [{ data: equipeBrut }, { data: talents }] = await Promise.all([
    supabase.rpc("equipe_projet", { p_project_id: projectId }),
    supabase
      .from("project_co_authors")
      .select("id, invited_email, profile_id, status, role:roles(label_fr)")
      .eq("project_id", projectId)
      .returns<
        { id: string; invited_email: string; profile_id: string | null; status: string; role: { label_fr: string } | null }[]
      >(),
  ]);
  const equipe = ((equipeBrut ?? []) as { profile_id: string; nom: string | null; role: string | null }[]).map((m) => ({
    cle: m.profile_id,
    nom: m.nom ?? "Membre",
    role: m.role,
    enAttente: null as string | null,
  }));
  for (const t of talents ?? []) {
    if (t.status === "refuse") continue;
    if (t.status === "accepte" && t.profile_id && equipe.some((m) => m.cle === t.profile_id)) continue;
    equipe.push({
      cle: t.id,
      nom: t.invited_email,
      role: t.role?.label_fr ?? null,
      enAttente: t.profile_id && t.status !== "accepte" ? "Invitation envoyée" : "Pas encore inscrit",
    });
  }
  return (
    <>
      {equipe.length > 0 && (
        <ul className={s.liste}>
          {equipe.map((m) => (
            <li key={m.cle}>
              <strong>{m.nom}</strong>
              {m.role && <span>{m.role}</span>}
              {m.enAttente && <em>{m.enAttente}</em>}
            </li>
          ))}
        </ul>
      )}
      <AjouterUnTalent projectId={projectId} />
    </>
  );
}

/** Le nombre de talents rattachés ou invités (hors refus) : pour la coche de la ligne. */
export async function nombreTalents(projectId: string) {
  const supabase = await createClient();
  const { count } = await supabase
    .from("project_co_authors")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId)
    .neq("status", "refuse");
  return count ?? 0;
}
