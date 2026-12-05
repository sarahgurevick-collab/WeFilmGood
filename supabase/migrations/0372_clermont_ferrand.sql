-- « Clermont-Ferrand » partout (05/12/2026, Sarah : « Partout écrire Clermont-Ferrand ») :
-- les sélections de la Maison « Clermont 2017 » deviennent « Clermont-Ferrand 2017 »
-- (159 fiches, appliqué le 05/12).
update public.project_selections
   set libelle = regexp_replace(libelle, '^Clermont ', 'Clermont-Ferrand ')
 where libelle ~ '^Clermont [0-9]{4}$';
