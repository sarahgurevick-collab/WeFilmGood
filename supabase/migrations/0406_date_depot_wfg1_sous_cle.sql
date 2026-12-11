-- La date de dépôt de WFG 1 passe dans une table à part, lisible de l'auteur
-- du projet et de l'administration seulement (11/12/2026, Sarah : « Ne pas
-- rendre cela visible pour les autres talents. Cela ne les concerne pas de
-- savoir si le projet est ancien »). Posée en colonne sur projects (0404),
-- elle se lisait par l'API de tout membre qui voit la fiche.

create table if not exists public.projets_depot_wfg1 (
  project_id uuid primary key references public.projects(id) on delete cascade,
  depose_le timestamptz not null
);

comment on table public.projets_depot_wfg1 is
  'Date du dernier dépôt du projet sur WFG 1 (wfg1_final.projects.date, heure de Paris). Auteur et administration seulement.';

alter table public.projets_depot_wfg1 enable row level security;

drop policy if exists "date de dépôt WFG 1 : auteur et administration" on public.projets_depot_wfg1;
create policy "date de dépôt WFG 1 : auteur et administration" on public.projets_depot_wfg1
  for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
  );

revoke all on public.projets_depot_wfg1 from anon, authenticated;
grant select on public.projets_depot_wfg1 to authenticated;

insert into public.projets_depot_wfg1 (project_id, depose_le)
select id, depose_wfg1_le from public.projects where depose_wfg1_le is not null
on conflict (project_id) do nothing;

create or replace function public.dates_depot_projets(ids uuid[])
 returns table(project_id uuid, depose_le timestamp with time zone)
 language sql
 stable security definer
 set search_path to ''
as $function$
  select p.id,
         coalesce(
           d.depose_le,
           e.envoye_le::timestamp at time zone 'Europe/Paris',
           p.created_at)
  from public.projects p
  left join public.projets_depot_wfg1 d on d.project_id = p.id
  left join public.projets_envois_maison e on e.project_id = p.id
  where p.id = any(ids) and public.is_admin();
$function$;

alter table public.projects drop column if exists depose_wfg1_le;

notify pgrst, 'reload schema';
