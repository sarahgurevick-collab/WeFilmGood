-- Le long métrage proche du CinéCrush est diffusé sur WFG (26/12/2026, Sarah :
-- « Les vidéos des longs métrages seront sur Vimeo »). On garde, par film,
-- l'identifiant Vimeo de la vidéo, avec sa clé « ?h=… » quand la vidéo est
-- non répertoriée. Posé depuis /admin/cinecrush.
alter table public.films_cnc
  add column if not exists video_vimeo text
  check (video_vimeo is null or video_vimeo ~ '^[0-9]{6,12}(\?h=[0-9a-f]{6,20})?$');
