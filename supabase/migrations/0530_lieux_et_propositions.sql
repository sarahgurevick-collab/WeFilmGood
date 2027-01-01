-- Les lieux de tournage proposés aux auteurs (01/01/2027, Sarah).
-- « Chacun dépose » son lieu ; il le propose à un projet ; « pour que la
-- proposition s'affiche, l'auteur doit la valider ». L'auteur peut aussi
-- piocher dans la galerie : le lieu est alors validé d'office.
-- Les photos vont dans « project-media », dans le dossier du déposant.

create table public.lieux (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  nom text not null check (char_length(btrim(nom)) between 2 and 120),
  ville text not null check (char_length(btrim(ville)) between 2 and 120),
  description text check (description is null or char_length(description) <= 600),
  -- D'où vient le lieu : un membre, ou (posé par l'administration) un partenaire privé ou une Région.
  origine text not null default 'membre' check (origine in ('membre', 'partenaire', 'region')),
  -- Le nom du partenaire ou de la Région, quand l'administration dépose pour eux.
  propose_par text check (propose_par is null or char_length(propose_par) <= 120),
  site_web text check (site_web is null or site_web ~* '^https?://'),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lieux_owner on public.lieux (owner_id);

create table public.lieu_propositions (
  id uuid primary key default gen_random_uuid(),
  lieu_id uuid not null references public.lieux(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  statut text not null default 'propose' check (statut in ('propose', 'valide', 'refuse')),
  created_at timestamptz not null default now(),
  decide_le timestamptz,
  unique (lieu_id, project_id)
);
create index lieu_propositions_projet on public.lieu_propositions (project_id, statut);

alter table public.lieux enable row level security;
alter table public.lieu_propositions enable row level security;

-- La galerie se lit entre membres.
create policy "lieux lisibles par les membres" on public.lieux
  for select using (auth.uid() is not null);
-- Un membre dépose comme « membre » ; partenaire et Région : l'administration seule.
create policy "chacun dépose ses lieux" on public.lieux
  for insert with check (is_admin() or (owner_id = auth.uid() and origine = 'membre' and propose_par is null));
create policy "chacun modifie ses lieux" on public.lieux
  for update using (is_admin() or owner_id = auth.uid())
  with check (is_admin() or (owner_id = auth.uid() and origine = 'membre' and propose_par is null));
create policy "chacun retire ses lieux" on public.lieux
  for delete using (is_admin() or owner_id = auth.uid());

create function public.lieu_est_a_moi(p_lieu uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from lieux where id = p_lieu and owner_id = auth.uid()) $$;
create function public.projet_est_a_moi(p_project uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from projects where id = p_project and owner_id = auth.uid()) $$;
revoke all on function public.lieu_est_a_moi(uuid), public.projet_est_a_moi(uuid) from public, anon;
grant execute on function public.lieu_est_a_moi(uuid), public.projet_est_a_moi(uuid) to authenticated, service_role;

-- Une proposition validée se lit entre membres ; les autres : le déposant, l'auteur, l'administration.
create policy "propositions lisibles" on public.lieu_propositions
  for select using (
    is_admin()
    or (statut = 'valide' and auth.uid() is not null)
    or lieu_est_a_moi(lieu_id)
    or projet_est_a_moi(project_id)
  );
-- Le déposant propose (en attente) ; l'auteur pioche dans la galerie (validé d'office).
create policy "proposer un lieu" on public.lieu_propositions
  for insert with check (
    is_admin()
    or projet_est_a_moi(project_id)
    or (lieu_est_a_moi(lieu_id) and statut = 'propose' and decide_le is null)
  );
-- Seul l'auteur décide.
create policy "l'auteur décide" on public.lieu_propositions
  for update using (is_admin() or projet_est_a_moi(project_id))
  with check (is_admin() or projet_est_a_moi(project_id));
create policy "retirer une proposition" on public.lieu_propositions
  for delete using (is_admin() or projet_est_a_moi(project_id) or (lieu_est_a_moi(lieu_id) and statut = 'propose'));

grant select, insert, update, delete on public.lieux, public.lieu_propositions to authenticated;
grant all on public.lieux, public.lieu_propositions to service_role;
