-- Le plafond d'ouvertures de fiches (01/01/2027, Sarah : « Oui, construis le
-- plafond et ferme la lecture directe »). Un compte, même adhérent, pouvait
-- lire en direct dans la base les 8 000 personnages : une IA aussi.
--   * 10 nouvelles fiches par jour, 50 par semaine (du lundi, heure de Paris) ;
--   * à la limite du jour, le membre peut demander 10 fiches de plus, dans la
--     limite des 50 de la semaine ;
--   * une fiche déjà ouverte ne recompte jamais ; ses projets, ceux de son
--     équipe, ceux ouverts avec un soleil et le CinéCrush de la semaine ne
--     comptent pas ;
--   * les personnages ne se lisent plus en direct que pour une fiche ouverte.

create table public.ouvertures_fiches (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  ouvert_le timestamptz not null default now(),
  primary key (profile_id, project_id)
);
create index ouvertures_fiches_jour on public.ouvertures_fiches (profile_id, ouvert_le);

create table public.ouvertures_supplements (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  jour date not null,
  nombre integer not null default 0,
  primary key (profile_id, jour)
);

alter table public.ouvertures_fiches enable row level security;
alter table public.ouvertures_supplements enable row level security;
create policy "chacun voit ses ouvertures" on public.ouvertures_fiches for select using (profile_id = auth.uid() or is_admin());
create policy "chacun voit ses suppléments" on public.ouvertures_supplements for select using (profile_id = auth.uid() or is_admin());
grant select on public.ouvertures_fiches, public.ouvertures_supplements to authenticated;
grant all on public.ouvertures_fiches, public.ouvertures_supplements to service_role;

-- Les fiches déjà ouvertes avant ce jour restent ouvertes, sans compter.
insert into public.ouvertures_fiches (profile_id, project_id, ouvert_le)
select v.viewer_id, v.project_id, v.first_viewed_at
from public.project_views v
join public.profiles pr on pr.id = v.viewer_id
on conflict do nothing;

-- Les fiches qui ne comptent jamais pour ce membre.
create or replace function public.fiche_sans_compteur(p_project uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    public.is_admin()
    or exists (select 1 from projects p where p.id = p_project and p.owner_id = auth.uid())
    or exists (select 1 from project_co_authors c where c.project_id = p_project and c.profile_id = auth.uid())
    or exists (select 1 from gravity_ouvertures o where o.project_id = p_project and o.profile_id = auth.uid())
    or exists (select 1 from cinecrush k where k.project_id = p_project and k.semaine = public.dimanche_de_la_semaine())
    -- Le lecteur à qui la fiche de lecture est confiée.
    or exists (select 1 from reading_assignments a where a.project_id = p_project and a.reader_id = auth.uid()
               and a.status in ('proposee', 'en_cours', 'rendue'))
  );
$$;

create function public.fiche_ouverte(p_project uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.fiche_sans_compteur(p_project)
      or exists (select 1 from ouvertures_fiches o where o.project_id = p_project and o.profile_id = auth.uid());
$$;

-- Où en est le membre : ouvertures du jour et de la semaine, et leurs limites.
create function public.etat_ouvertures() returns jsonb
language sql stable security definer set search_path = public as $$
  with t as (
    select ((now() at time zone 'Europe/Paris')::date)::timestamp at time zone 'Europe/Paris' as debut_jour,
           date_trunc('week', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris' as debut_semaine,
           (now() at time zone 'Europe/Paris')::date as jour
  ), c as (
    select (select count(*) from ouvertures_fiches o, t where o.profile_id = auth.uid() and o.ouvert_le >= t.debut_jour)::int as jour,
           (select count(*) from ouvertures_fiches o, t where o.profile_id = auth.uid() and o.ouvert_le >= t.debut_semaine)::int as semaine,
           10 + coalesce((select s.nombre from ouvertures_supplements s, t where s.profile_id = auth.uid() and s.jour = t.jour), 0) as limite_jour
  )
  select jsonb_build_object(
    'jour', c.jour, 'limite_jour', c.limite_jour,
    'semaine', c.semaine, 'limite_semaine', 50,
    'peut_demander', c.jour >= c.limite_jour and c.semaine < 50
  ) from c;
$$;

-- Ouvrir une fiche : rend « ouverte », ou le motif du refus (« ferme », « plafond »).
create function public.ouvrir_fiche(p_project uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  moi uuid := auth.uid();
  etat jsonb;
begin
  if moi is null then
    return jsonb_build_object('ouverte', false, 'motif', 'ferme');
  end if;
  if public.fiche_sans_compteur(p_project) then
    return jsonb_build_object('ouverte', true, 'comptee', false);
  end if;
  -- Il faut avoir le droit de lire ce projet (mêmes règles que la table projects).
  if not exists (select 1 from projects p where p.id = p_project and p.is_public
                 and (public.lit_les_fiches() or public.projet_ouvert_ou_equipe(p.id))) then
    return jsonb_build_object('ouverte', false, 'motif', 'ferme');
  end if;
  -- Un seul calcul à la fois par membre : un robot ne passe pas en parallèle.
  perform pg_advisory_xact_lock(hashtextextended(moi::text, 531));
  if exists (select 1 from ouvertures_fiches o where o.project_id = p_project and o.profile_id = moi) then
    return public.etat_ouvertures() || jsonb_build_object('ouverte', true, 'comptee', true);
  end if;
  etat := public.etat_ouvertures();
  if (etat->>'jour')::int >= (etat->>'limite_jour')::int or (etat->>'semaine')::int >= 50 then
    return etat || jsonb_build_object('ouverte', false, 'motif', 'plafond');
  end if;
  insert into ouvertures_fiches (profile_id, project_id) values (moi, p_project);
  return public.etat_ouvertures() || jsonb_build_object('ouverte', true, 'comptee', true);
end;
$$;

-- Demander 10 fiches de plus pour aujourd'hui, dans la limite de la semaine.
create function public.demander_ouvertures() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  moi uuid := auth.uid();
  etat jsonb;
begin
  if moi is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(moi::text, 531));
  etat := public.etat_ouvertures();
  if (etat->>'peut_demander')::boolean then
    insert into ouvertures_supplements (profile_id, jour, nombre)
    values (moi, (now() at time zone 'Europe/Paris')::date, 10)
    on conflict (profile_id, jour) do update set nombre = ouvertures_supplements.nombre + 10;
  end if;
  return public.etat_ouvertures();
end;
$$;

revoke all on function public.fiche_sans_compteur(uuid), public.fiche_ouverte(uuid), public.etat_ouvertures(),
  public.ouvrir_fiche(uuid), public.demander_ouvertures() from public, anon;
grant execute on function public.fiche_sans_compteur(uuid), public.fiche_ouverte(uuid), public.etat_ouvertures(),
  public.ouvrir_fiche(uuid), public.demander_ouvertures() to authenticated, service_role;

-- Les personnages ne se lisent plus en direct que pour une fiche ouverte.
drop policy "personnages visibles par les membres, tous par l'admin" on public.characters;
create policy "personnages lisibles : fiche ouverte, auteur, admin" on public.characters
  for select using (
    is_admin()
    or exists (select 1 from public.projects p
               where p.id = characters.project_id
                 and (p.owner_id = auth.uid()
                      or (auth.uid() is not null and p.is_public and public.fiche_ouverte(p.id))))
  );
