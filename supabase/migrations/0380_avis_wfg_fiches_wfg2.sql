-- L'« Avis WeFilmGood » d'un projet labellisé (Sarah, 07/12/2026).
-- La fiche projet ne lisait que les avis repris de WFG 1
-- (legacy_reading_reports.wfg_review) : l'avis écrit sous une fiche de
-- lecture de WFG 2 (reading_reports.label_motivation, fiche validée par
-- l'administration) n'arrivait jamais sur la fiche. Les deux sont lus ;
-- le plus récent l'emporte.
create or replace function public.avis_wfg_projet(p_project_id uuid)
returns text
language sql
stable security definer
set search_path to ''
as $function$
  select a.texte
  from (
    select btrim(l.wfg_review) as texte, l.read_at as le
    from public.legacy_reading_reports l
    where l.project_id = p_project_id
      and l.statut = 2
      and coalesce(btrim(l.wfg_review), '') <> ''
    union all
    select btrim(r.label_motivation), coalesce(r.admin_validated_at, r.submitted_at)
    from public.reading_reports r
    where r.project_id = p_project_id
      and r.status = 'validee_admin'
      and coalesce(btrim(r.label_motivation), '') <> ''
  ) a
  join public.projects p on p.id = p_project_id
  where p.status = 'labellise'
  order by a.le desc nulls last
  limit 1;
$function$;
