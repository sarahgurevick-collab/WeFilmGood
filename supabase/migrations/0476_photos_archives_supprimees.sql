-- Photos d'archives : « l'option suppression » (15/12/2026, Sarah : « il faut
-- pour cela que je supprime les photos inutiles. Peux tu mettre l'option
-- suppression »). La photo disparaît de /admin/photos et ne peut plus aller
-- en ligne ; le fichier reste dans le bucket photos-archives (seule copie
-- des photos Facebook depuis la perte du disque dur), on peut la rendre.
-- La ligne reste aussi pour qu'un nouvel import ne la fasse pas revenir.
alter table public.photos_archives add column if not exists supprimee_le timestamptz;
