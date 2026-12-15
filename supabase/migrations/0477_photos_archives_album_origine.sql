-- Photos d'archives : Sarah peut renommer un dossier (15/12/2026 : « peux tu
-- me permettre de changer le titre du dossier car c'est lui qui
-- s'affiche »). Le nom du dossier sert de légende sur le site et dit à quel
-- festival et à quelle année vont les photos. Le nom d'origine (celui de
-- Facebook) est gardé ici la première fois qu'un dossier est renommé.
alter table public.photos_archives add column if not exists album_origine text;
