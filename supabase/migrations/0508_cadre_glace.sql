-- Un quatrième cadre pour la carte du CinéCrush dans les Galaxies
-- (26/12/2026, Sarah) : « glace », des blocs de glace et du givre autour
-- de l'image. Le faux projet « Coming Soon » le prend à la place du
-- fronton d'ampoules.
alter table public.cinecrush drop constraint if exists cinecrush_cadre_check;
alter table public.cinecrush
  add constraint cinecrush_cadre_check check (cadre in ('cinema', 'tableau', 'fleuri', 'glace'));

update public.cinecrush set cadre = 'glace'
 where project_id = '52e620b7-7629-4101-be6d-07ff68bffe71';

notify pgrst, 'reload schema';
