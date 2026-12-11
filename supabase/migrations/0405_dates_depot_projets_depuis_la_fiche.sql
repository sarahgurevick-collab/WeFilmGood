-- La date de dépôt de l'écran des membres (0211) lisait la copie de WFG 1 de
-- septembre (schéma wfg1) : les 222 fiches arrivées à la réimportation de
-- novembre y montraient la date de la reprise, et 24 projets redéposés entre
-- les deux copies une date dépassée. Elle lit maintenant la date gardée sur
-- la fiche (0404, copie finale du 14/11/2026) — Sarah, 11/12/2026.

create or replace function public.dates_depot_projets(ids uuid[])
 returns table(project_id uuid, depose_le timestamp with time zone)
 language sql
 stable security definer
 set search_path to ''
as $function$
  select p.id,
         coalesce(
           p.depose_wfg1_le,
           e.envoye_le::timestamp at time zone 'Europe/Paris',
           p.created_at)
  from public.projects p
  left join public.projets_envois_maison e on e.project_id = p.id
  where p.id = any(ids) and public.is_admin();
$function$;

notify pgrst, 'reload schema';
