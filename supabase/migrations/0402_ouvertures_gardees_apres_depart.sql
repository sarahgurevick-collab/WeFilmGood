-- La trace des ouvertures de projets reste quand le membre qui a ouvert
-- le projet est supprimé (10/12/2026, Sarah : « Oui, la garder »). Elle
-- sert de preuve de présentation (CGUV) et vit aussi longtemps que le
-- projet (« Tant qu'il existe ») : la suppression d'un projet efface
-- toujours ses ouvertures.
--
-- On copie le nom (et la société) du membre au moment de l'ouverture ;
-- si son profil est supprimé, la ligne reste avec profile_id vide.

alter table public.gravity_ouvertures
  add column if not exists nom_membre text,
  add column if not exists societe_membre text;

update public.gravity_ouvertures o
   set nom_membre = p.full_name, societe_membre = p.societe
  from public.profiles p
 where p.id = o.profile_id and o.nom_membre is null;

create or replace function public.gravity_ouvertures_nom_membre() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if new.profile_id is not null and new.nom_membre is null then
    select full_name, societe into new.nom_membre, new.societe_membre
      from public.profiles where id = new.profile_id;
  end if;
  return new;
end $$;

drop trigger if exists gravity_ouvertures_nom_membre on public.gravity_ouvertures;
create trigger gravity_ouvertures_nom_membre
  before insert on public.gravity_ouvertures
  for each row execute function public.gravity_ouvertures_nom_membre();

-- La clé primaire empêchait un profile_id vide : elle devient un index
-- unique, qui joue le même rôle (un membre n'ouvre un projet qu'une fois).
alter table public.gravity_ouvertures drop constraint if exists gravity_ouvertures_pkey;
create unique index if not exists gravity_ouvertures_membre_projet
  on public.gravity_ouvertures (profile_id, project_id);
alter table public.gravity_ouvertures alter column profile_id drop not null;

alter table public.gravity_ouvertures drop constraint if exists gravity_ouvertures_profile_id_fkey;
alter table public.gravity_ouvertures
  add constraint gravity_ouvertures_profile_id_fkey
  foreign key (profile_id) references public.profiles(id) on delete set null;
