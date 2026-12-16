-- Onglet admin « CinéFans avec un métier » (16/12/2026). Sarah : « pas un
-- fichier xls. Un onglet en admin ». Les Galaxies sont fermées aux CinéFans
-- depuis ce jour ; or 726 d'entre eux ont un métier : les professionnels de
-- WFG 1 jamais validés, rangés CinéFans le 08/10 (0147). Elle tranche un par
-- un : une autre catégorie (admin_changer_categorie), ou « CinéFan », noté ici
-- pour que la personne ne revienne pas dans la liste.
create table public.cinefans_confirmes (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  pose_le timestamptz not null default now()
);
alter table public.cinefans_confirmes enable row level security;
revoke all on public.cinefans_confirmes from public, anon, authenticated;
grant all on public.cinefans_confirmes to service_role;

create or replace function public.cinefans_avec_metier()
returns table (
  profile_id uuid, prenom text, nom text, email text, metiers text[],
  societe text, bio text, site text, ville text, pays text,
  equipes text, inscrit_le timestamptz
)
language sql stable security definer
set search_path to 'public'
as $$
  select o.id, o.first_name, o.last_name,
         case when u.email like '%@sans-adresse.invalid' then null else u.email::text end,
         m.metiers,
         nullif(btrim(o.societe), ''),
         nullif(btrim(coalesce(nullif(btrim(o.biofilmo), ''), o.bio)), ''),
         nullif(btrim(o.website), ''),
         nullif(btrim(o.city), ''),
         nullif(btrim(o.country), ''),
         (select string_agg(distinct p.title, ' ; ') from public.project_co_authors c
            join public.projects p on p.id = c.project_id where c.profile_id = o.id),
         o.created_at
  from public.profiles o
  join lateral (select array_agg(r.role_slug order by r.role_slug) as metiers
                from public.profile_roles r
                where r.profile_id = o.id and r.role_slug <> 'lecteur') m on m.metiers is not null
  left join auth.users u on u.id = o.id
  where public.is_admin()
    and o.category::text = 'cinephile'
    and o.anonymized_at is null and o.departed_at is null
    and not exists (select 1 from public.cinefans_confirmes k where k.profile_id = o.id)
  order by o.created_at desc
$$;
revoke all on function public.cinefans_avec_metier() from public, anon;
grant execute on function public.cinefans_avec_metier() to authenticated;
notify pgrst, 'reload schema';
