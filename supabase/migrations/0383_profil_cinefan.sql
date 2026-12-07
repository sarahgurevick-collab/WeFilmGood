-- Le profil du CinéFan (07/12/2026, Sarah) : « Son âge est important »,
-- « S'il est étudiant », « S'il est à la retraite » ; « si c'est NON aux 2, il
-- est actif. C'est pour éviter l'option "chômage" qui peut être désagréable ».
-- On garde l'année de naissance (l'âge se calcule), et deux oui/non qui ne
-- peuvent pas être vrais ensemble.

alter table public.profiles
  add column if not exists annee_naissance smallint,
  add column if not exists etudiant boolean not null default false,
  add column if not exists retraite boolean not null default false;

alter table public.profiles drop constraint if exists profiles_annee_naissance_plausible;
alter table public.profiles add constraint profiles_annee_naissance_plausible
  check (annee_naissance is null or annee_naissance between 1900 and 2100);

alter table public.profiles drop constraint if exists profiles_etudiant_ou_retraite;
alter table public.profiles add constraint profiles_etudiant_ou_retraite
  check (not (etudiant and retraite));
