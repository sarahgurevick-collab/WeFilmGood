-- Les 3 films préférés d'un CinéFan (09/12/2026). Sarah : « J'aimerais leur
-- demander les 3 films qu'ils préfèrent […] en non obligatoire », le
-- CinéFan n'ayant ni biographie ni métier à montrer. Même principe que les
-- films proches cités par l'auteur (0320) : le film est choisi dans la base
-- (film_id), ou gardé tel qu'écrit s'il n'y est pas. Trois au plus.
create table if not exists public.profil_films_preferes (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  titre      text not null check (length(btrim(titre)) between 1 and 200),
  film_id    bigint references public.films_cnc(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists profil_films_preferes_film on public.profil_films_preferes (profile_id, film_id) where film_id is not null;
create unique index if not exists profil_films_preferes_titre on public.profil_films_preferes (profile_id, lower(titre)) where film_id is null;

create or replace function public.trois_films_preferes_au_plus()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  if (select count(*) from public.profil_films_preferes where profile_id = new.profile_id) >= 3 then
    raise exception 'Trois films au plus.';
  end if;
  return new;
end $$;
drop trigger if exists trois_films_preferes_au_plus on public.profil_films_preferes;
create trigger trois_films_preferes_au_plus before insert on public.profil_films_preferes
  for each row execute function public.trois_films_preferes_au_plus();

alter table public.profil_films_preferes enable row level security;
-- Visibles des membres connectés (rien sans compte) ; chacun gère les siens.
drop policy if exists "films préférés visibles des membres" on public.profil_films_preferes;
create policy "films préférés visibles des membres" on public.profil_films_preferes
  for select to authenticated using (true);
drop policy if exists "chacun ajoute ses films préférés" on public.profil_films_preferes;
create policy "chacun ajoute ses films préférés" on public.profil_films_preferes
  for insert to authenticated with check (profile_id = auth.uid());
drop policy if exists "chacun retire ses films préférés" on public.profil_films_preferes;
create policy "chacun retire ses films préférés" on public.profil_films_preferes
  for delete to authenticated using (profile_id = auth.uid() or public.is_admin());
revoke all on public.profil_films_preferes from anon;
grant select, insert, delete on public.profil_films_preferes to authenticated;
