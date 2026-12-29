-- =====================================================================
-- CinéCrush : le film d'essai (Everest, 7795) peut porter une vidéo YouTube
-- (29/12/2026, Sarah : « Autorise juste pour le film test »). À la place de
-- la Masterclass d'essai, un trailer d'escalade. Tous les autres films
-- restent sur Vimeo seulement. Forme gardée : « yt: » puis les 11 caractères
-- de la vidéo. À retirer avec la vidéo d'essai avant l'ouverture.
-- =====================================================================

alter table public.films_cnc drop constraint if exists films_cnc_video_vimeo_check;
alter table public.films_cnc add constraint films_cnc_video_vimeo_check check (
  video_vimeo is null
  or video_vimeo ~ '^[0-9]{6,12}(\?h=[0-9a-f]{6,20})?$'
  or (id = 7795 and video_vimeo ~ '^yt:[A-Za-z0-9_-]{11}$')
);

-- Avant : 669374688 (Masterclass Jacques Fieschi, sur Vimeo).
update public.films_cnc set video_vimeo = 'yt:5FCxN-_9j7k' where id = 7795;
