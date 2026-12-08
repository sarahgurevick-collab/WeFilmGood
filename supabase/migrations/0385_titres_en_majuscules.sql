-- Titres des projets en MAJUSCULES (08/12, Sarah : « je pense que les titres
-- sont vraiment mieux en MAJUSCULE »). Les titres actuels sont gardés tels
-- quels dans projets_titres_avant_majuscules, pour pouvoir revenir en arrière.
-- Le titre et l'ancien titre passent en majuscules, et le déclencheur met en
-- majuscules tout titre écrit ensuite (création ou modification d'une fiche).

create table if not exists public.projets_titres_avant_majuscules (
  project_id uuid primary key references public.projects(id) on delete cascade,
  title text not null,
  ancien_titre text,
  garde_le timestamptz not null default now()
);
alter table public.projets_titres_avant_majuscules enable row level security;
-- Aucune règle : seule l'administration (clé de service) y lit.

insert into public.projets_titres_avant_majuscules (project_id, title, ancien_titre)
select id, title, ancien_titre
  from public.projects
 where title <> upper(title) or (ancien_titre is not null and ancien_titre <> upper(ancien_titre))
on conflict (project_id) do nothing;

create or replace function public.titre_en_majuscules()
returns trigger
language plpgsql
as $$
begin
  new.title := upper(new.title);
  if new.ancien_titre is not null then
    new.ancien_titre := upper(new.ancien_titre);
  end if;
  return new;
end;
$$;

drop trigger if exists titre_en_majuscules on public.projects;
create trigger titre_en_majuscules
  before insert or update of title, ancien_titre on public.projects
  for each row execute function public.titre_en_majuscules();

update public.projects
   set title = upper(title),
       ancien_titre = upper(ancien_titre)
 where title <> upper(title) or (ancien_titre is not null and ancien_titre <> upper(ancien_titre));
