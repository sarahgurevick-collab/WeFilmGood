-- =====================================================================
-- CinéCrush : la note sur 5 et le film cadeau (27/12/2026, Sarah : « Le
-- vote devient une note sur 5 », « Il faut avoir vu le storypitch ET avoir
-- voté pour débloquer le film cadeau », vu « jusqu'au bout »).
-- =====================================================================

-- 1. L'étoile unique (0482) devient une note de 1 à 5. Les étoiles déjà
--    données (essais d'avant le lancement) valent 5.
alter table public.cinecrush_votes add column if not exists note smallint;
update public.cinecrush_votes set note = 5 where note is null;
alter table public.cinecrush_votes alter column note set not null;
alter table public.cinecrush_votes drop constraint if exists cinecrush_votes_note;
alter table public.cinecrush_votes add constraint cinecrush_votes_note check (note between 1 and 5);

-- Le membre peut changer sa note pendant la semaine.
drop policy if exists "votes : un membre change sa note pendant la semaine" on public.cinecrush_votes;
create policy "votes : un membre change sa note pendant la semaine" on public.cinecrush_votes
  for update using (profile_id = auth.uid() and public.cinecrush_vote_ouvert(cinecrush_id))
  with check (profile_id = auth.uid() and public.cinecrush_vote_ouvert(cinecrush_id));
grant update (note) on public.cinecrush_votes to authenticated;

-- 2. Qui a regardé le StoryPitch de la semaine jusqu'au bout.
create table if not exists public.cinecrush_storypitch_vus (
  cinecrush_id uuid not null references public.cinecrush(id) on delete cascade,
  profile_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  vu_le timestamptz not null default now(),
  primary key (cinecrush_id, profile_id)
);
alter table public.cinecrush_storypitch_vus enable row level security;

drop policy if exists "storypitch vus : chacun lit les siens" on public.cinecrush_storypitch_vus;
create policy "storypitch vus : chacun lit les siens" on public.cinecrush_storypitch_vus
  for select using (profile_id = auth.uid());

drop policy if exists "storypitch vus : pendant la semaine" on public.cinecrush_storypitch_vus;
create policy "storypitch vus : pendant la semaine" on public.cinecrush_storypitch_vus
  for insert with check (profile_id = auth.uid() and public.cinecrush_vote_ouvert(cinecrush_id));

revoke all on public.cinecrush_storypitch_vus from anon, public, authenticated;
grant select, insert on public.cinecrush_storypitch_vus to authenticated;
grant all on public.cinecrush_storypitch_vus to service_role;

-- 3. Le long métrage : sa bande-annonce, la bio et le portrait de qui l'a
--    réalisé, posés depuis /admin/cinecrush. Rien ne s'affiche si c'est vide.
alter table public.films_cnc
  add column if not exists bande_annonce text,
  add column if not exists realisateur_bio text,
  add column if not exists realisateur_portrait text;
