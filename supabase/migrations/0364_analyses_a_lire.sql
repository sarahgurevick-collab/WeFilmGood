-- =====================================================================
-- L'analyse qui attend son auteur (04/12/2026, Sarah : « Comment sait-il
-- qu'il a une fiche qui l'attend ? » — rien ne le lui disait).
--
-- Les projets de l'auteur dont une analyse est publiée et qu'il n'a pas
-- encore ouverte (reading_report_lectures, migration 0327) : la pastille
-- de « Mes projets » les compte, et la page s'ouvre sur le premier.
-- Les anciennes fiches de WFG 1 n'en font pas partie.
-- =====================================================================

create or replace function public.mes_analyses_a_lire()
returns table (project_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select pr.id
  from public.reading_report_publications pub
  join public.reading_reports r on r.id = pub.reading_report_id
  join public.projects pr on pr.id = r.project_id
  where r.status = 'validee_admin'
    and pr.owner_id = auth.uid()
    and not exists (select 1 from public.reading_report_lectures l where l.reading_report_id = r.id)
  group by pr.id
  order by max(pub.published_at) desc;
$$;

revoke all on function public.mes_analyses_a_lire() from public, anon;
grant execute on function public.mes_analyses_a_lire() to authenticated;

notify pgrst, 'reload schema';
