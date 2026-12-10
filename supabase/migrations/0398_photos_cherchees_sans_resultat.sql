-- « Bio sans photo » : les talents dont Sarah a déjà cherché la photo sans
-- rien trouver sortent de la liste (10/12/2026 : « Peux-tu les enlever de la
-- page ? Sinon je ne vais pas me souvenir que c'est déjà cherché »).
-- Rien n'est changé sur le profil : c'est seulement un mémo de la page.
create table if not exists public.photos_cherchees_sans_resultat (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  cherche_le timestamptz not null default now()
);
alter table public.photos_cherchees_sans_resultat enable row level security;
create policy "admin lit les photos cherchées" on public.photos_cherchees_sans_resultat
  for select to authenticated using (public.is_admin());

-- Les six premiers, cherchés par Sarah le 10/12.
insert into public.photos_cherchees_sans_resultat (profile_id) values
  ('ce758478-f9fa-49f0-b17e-e3dd795a8fce'), -- Ali Abbass
  ('321a3536-ff8e-4b3d-b85f-a284c20e3448'), -- Ragnane Aboubacar
  ('7e6edc1e-9de1-44d3-9be5-8ed9af62c309'), -- Alexandre Adam
  ('98674fd0-4d7c-40b9-aef0-6c7de05fa9b0'), -- Jos AFONSO
  ('aa51f2d4-8882-4442-861b-170a6c3267a5'), -- Olivier Aknin
  ('49393bfb-2f62-4114-8da7-37f5ef15c07f')  -- Brahim ALI CHERIF
on conflict do nothing;
