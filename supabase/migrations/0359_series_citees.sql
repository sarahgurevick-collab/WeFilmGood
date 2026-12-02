-- Les séries citées dans les fiches de lecture (Sarah, 02/12/2026 : « ajoute
-- les séries citées dans le panneau »). films_cites range par numéro TMDB de
-- film ; une série, ou un film sans numéro TMDB, n'en a pas : elle est rangée
-- ici, par son numéro dans la base de films.
create table if not exists public.oeuvres_citees (
  film_id bigint not null references public.films_cnc(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  extrait text,
  created_at timestamptz not null default now(),
  primary key (film_id, project_id)
);
alter table public.oeuvres_citees enable row level security;
drop policy if exists "oeuvres_citees : administration" on public.oeuvres_citees;
create policy "oeuvres_citees : administration" on public.oeuvres_citees to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Pour le panneau « Films à voir » : la base de films n'est pas lisible
-- directement, même par l'administration.
create or replace function public.oeuvres_citees_du_projet(p_project uuid)
returns table (film_id bigint, titre text, annee smallint, realisateur text, serie boolean, extrait text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'réservé à l''administration';
  end if;
  return query
  select f.id, coalesce(f.titre_affiche, f.titre), coalesce(f.annee_sortie, f.annee_agrement),
         f.realisateur, f.source = 'tmdb-serie', o.extrait
    from oeuvres_citees o join films_cnc f on f.id = o.film_id
   where o.project_id = p_project
   order by o.created_at, f.id;
end;
$$;
revoke all on function public.oeuvres_citees_du_projet(uuid) from public, anon;
grant execute on function public.oeuvres_citees_du_projet(uuid) to authenticated;
