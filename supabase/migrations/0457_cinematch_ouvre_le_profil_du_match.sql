-- CinéMatch : l'adhérent contacte son match sans soleil (13/12/2026, Sarah :
-- « Oui, sans Soleil »). La page Adhésion le promet (« Contacte-le si tu le
-- souhaites ») mais, depuis la règle du 16/11 (0287), écrire à un talent depuis
-- son profil demandait toujours un soleil, match compris.
--
-- Quand le site montre à l'adhérent le nom de son match (adhésion + profil
-- complet), il note le profil comme ouvert, origine « cinematch » : la fiche se
-- montre en entier et il peut lui écrire, comme après un soleil — sans en
-- dépenser (les compteurs ne regardent que « jour » et « pack »). Un profil
-- ouvert le reste, comme avec un soleil.
alter table public.soleil_profils drop constraint soleil_profils_source_check;
alter table public.soleil_profils add constraint soleil_profils_source_check
  check (source = any (array['jour'::text, 'pack'::text, 'admin'::text, 'cinematch'::text]));
