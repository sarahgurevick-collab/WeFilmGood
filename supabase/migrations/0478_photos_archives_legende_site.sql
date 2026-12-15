-- Photos d'archives : une légende par photo, écrite par Sarah dans
-- /admin/photos (15/12/2026 : « j'ai besoin de mettre une legende sur des
-- photos qui sont dans le dossier », « ajoute de quoi déplacer une photo et
-- lui écrire sa légende »). Sur le site elle remplace le nom du dossier
-- sous la photo. La colonne legende (le texte d'origine de Facebook) ne
-- change pas et ne s'affiche pas sur le site.
alter table public.photos_archives add column if not exists legende_site text;
