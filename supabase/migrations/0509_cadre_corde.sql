-- Un cinquième cadre pour la carte du CinéCrush dans les Galaxies
-- (26/12/2026, Sarah) : « corde », une corde d'escalade avec ses nœuds et
-- ses mousquetons. Le faux projet « Coming Soon » le prend pour l'essai ;
-- la glace reste dans la galerie.
alter table public.cinecrush drop constraint if exists cinecrush_cadre_check;
alter table public.cinecrush
  add constraint cinecrush_cadre_check check (cadre in ('cinema', 'tableau', 'fleuri', 'glace', 'corde'));

update public.cinecrush set cadre = 'corde'
 where project_id = '52e620b7-7629-4101-be6d-07ff68bffe71';

notify pgrst, 'reload schema';
