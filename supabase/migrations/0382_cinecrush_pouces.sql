-- Le pouce sous un avis du CinéCrush (07/12/2026, Sarah, « le système de
-- YouTube » : « ajoute la photo et le pouce »). Un membre, un pouce par avis ;
-- il le reprend en touchant de nouveau.

create table if not exists public.cinecrush_pouces (
  commentaire_id uuid not null references public.cinecrush_commentaires(id) on delete cascade,
  profile_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  cree_le timestamptz not null default now(),
  primary key (commentaire_id, profile_id)
);

alter table public.cinecrush_pouces enable row level security;

drop policy if exists "pouces : lisibles des membres" on public.cinecrush_pouces;
create policy "pouces : lisibles des membres" on public.cinecrush_pouces
  for select using (auth.uid() is not null);

-- Seulement sous un avis publié, et seulement en son propre nom.
drop policy if exists "pouces : un membre pose le sien" on public.cinecrush_pouces;
create policy "pouces : un membre pose le sien" on public.cinecrush_pouces
  for insert with check (
    profile_id = auth.uid()
    and exists (
      select 1 from public.cinecrush_commentaires c
      where c.id = commentaire_id and c.statut = 'publie'
    )
  );

drop policy if exists "pouces : un membre reprend le sien" on public.cinecrush_pouces;
create policy "pouces : un membre reprend le sien" on public.cinecrush_pouces
  for delete using (profile_id = auth.uid());

revoke all on public.cinecrush_pouces from anon;
grant select, insert, delete on public.cinecrush_pouces to authenticated;
grant all on public.cinecrush_pouces to service_role;
