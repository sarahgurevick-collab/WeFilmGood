-- Le long métrage proche du CinéCrush (26/12/2026, Sarah : « On te propose
-- aussi un long métrage qui reprend des thématiques proches » ; « Ajoute le
-- long métrage proche à côté du projet »).
--
-- Un film de la base (films_cnc) par semaine programmée, choisi par
-- l'administration depuis /admin/films-proches. Facultatif : sans film, la
-- page CinéCrush ne montre que le projet.
alter table public.cinecrush
  add column if not exists film_id bigint references public.films_cnc(id) on delete set null;

notify pgrst, 'reload schema';
