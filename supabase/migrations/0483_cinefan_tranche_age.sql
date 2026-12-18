-- La tranche d'âge du CinéFan (18/12/2026, Sarah : « Je remplace les 2
-- boutons "etudiant" / "retraité" par un selecteur tranche d'age », « c'est à
-- partir de 18 ans », « Oui, fais-le avec ces 5 tranches ») : 18-24, 25-34,
-- 35-49, 50-59, 60 ans et plus — celles du CNC. Un seul choix.
--
-- Les colonnes etudiant et retraite restent en base, sans plus être lues ni
-- écrites par le site. Le seul « à la retraite » (né en 1945) passe en
-- « 60 ans et plus ».

alter table public.profiles
  add column if not exists tranche_age text;

alter table public.profiles drop constraint if exists profiles_tranche_age_connue;
alter table public.profiles add constraint profiles_tranche_age_connue
  check (tranche_age is null or tranche_age in ('18_24', '25_34', '35_49', '50_59', '60_plus'));

update public.profiles set tranche_age = '60_plus' where retraite and tranche_age is null;
