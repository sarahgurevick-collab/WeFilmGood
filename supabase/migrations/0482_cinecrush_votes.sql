-- =====================================================================
-- Le vote du CinéCrush (17/12/2026, Sarah : « on peut voter chaque semaine
-- et comparer à la fin du mois. Les votes seraient masqués », « entre les
-- quatre du mois (pas cinq) », « L'étoile rouge »).
--
-- Une étoile par membre et par projet, donnée ou reprise pendant la semaine
-- du projet. Personne n'en voit le nombre avant la fin de la quatrième
-- semaine du mois : chacun ne lit que les siennes, et les totaux passent par
-- cinecrush_resultats(), qui ne répond qu'une fois le mois fini.
-- =====================================================================

create table if not exists public.cinecrush_votes (
  cinecrush_id uuid not null references public.cinecrush(id) on delete cascade,
  profile_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  cree_le timestamptz not null default now(),
  primary key (cinecrush_id, profile_id)
);

alter table public.cinecrush_votes enable row level security;

-- La semaine de ce CinéCrush est-elle en cours ?
create or replace function public.cinecrush_vote_ouvert(p_cinecrush uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.cinecrush c
    where c.id = p_cinecrush and c.semaine = public.dimanche_de_la_semaine()
  );
$$;

-- Le membre connecté porte-t-il ce projet (auteur ou coauteur) ?
create or replace function public.cinecrush_est_le_mien(p_cinecrush uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.cinecrush c
    join public.projects p on p.id = c.project_id
    where c.id = p_cinecrush
      and (p.owner_id = auth.uid()
           or exists (select 1 from public.project_co_authors a
                      where a.project_id = p.id and a.profile_id = auth.uid() and a.status = 'accepte'))
  );
$$;

drop policy if exists "votes : chacun lit les siens" on public.cinecrush_votes;
create policy "votes : chacun lit les siens" on public.cinecrush_votes
  for select using (profile_id = auth.uid());

drop policy if exists "votes : un membre vote pendant la semaine" on public.cinecrush_votes;
create policy "votes : un membre vote pendant la semaine" on public.cinecrush_votes
  for insert with check (
    profile_id = auth.uid()
    and public.cinecrush_vote_ouvert(cinecrush_id)
    and not public.cinecrush_est_le_mien(cinecrush_id)
  );

drop policy if exists "votes : un membre reprend le sien pendant la semaine" on public.cinecrush_votes;
create policy "votes : un membre reprend le sien pendant la semaine" on public.cinecrush_votes
  for delete using (profile_id = auth.uid() and public.cinecrush_vote_ouvert(cinecrush_id));

revoke all on public.cinecrush_votes from anon, public, authenticated;
grant select, insert, delete on public.cinecrush_votes to authenticated;
grant all on public.cinecrush_votes to service_role;

-- Le quatrième dimanche du mois d'une date.
create or replace function public.quatrieme_dimanche(p_jour date)
returns date language sql immutable as $$
  select m + ((7 - extract(dow from m)::int) % 7) + 21
  from (select date_trunc('month', p_jour)::date as m) x;
$$;

-- Les étoiles des projets d'un mois : rien tant que la quatrième semaine
-- n'est pas finie.
create or replace function public.cinecrush_resultats(p_mois date)
returns table (cinecrush_id uuid, votes bigint)
language sql stable security definer set search_path to 'public' as $$
  select c.id, count(v.profile_id)
  from public.cinecrush c
  left join public.cinecrush_votes v on v.cinecrush_id = c.id
  where auth.uid() is not null
    and date_trunc('month', c.semaine) = date_trunc('month', p_mois)
    and public.dimanche_de_la_semaine() > public.quatrieme_dimanche(p_mois)
  group by c.id;
$$;

-- L'administration voit le compte à tout moment.
create or replace function public.cinecrush_compte_votes()
returns table (cinecrush_id uuid, votes bigint)
language sql stable security definer set search_path to 'public' as $$
  select v.cinecrush_id, count(*) from public.cinecrush_votes v
  where public.is_admin()
  group by v.cinecrush_id;
$$;

revoke all on function public.cinecrush_vote_ouvert(uuid), public.cinecrush_est_le_mien(uuid),
  public.cinecrush_resultats(date), public.cinecrush_compte_votes() from public, anon;
grant execute on function public.cinecrush_vote_ouvert(uuid), public.cinecrush_est_le_mien(uuid),
  public.cinecrush_resultats(date), public.cinecrush_compte_votes() to authenticated, service_role;

-- Quatre projets par mois, pas cinq : un cinquième dimanche reste libre (la
-- semaine du 29 novembre 2026, essai passé, est gardée).
alter table public.cinecrush drop constraint if exists cinecrush_quatre_par_mois;
alter table public.cinecrush add constraint cinecrush_quatre_par_mois
  check (extract(day from semaine) <= 28 or semaine < date '2026-12-01');
