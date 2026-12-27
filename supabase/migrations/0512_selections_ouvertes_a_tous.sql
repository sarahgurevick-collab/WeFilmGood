-- Les projets sélectionnés à PCDV 2027 et Clermont-Ferrand 2027 s'ouvrent à
-- tous les talents, sans adhésion ni soleil — Sarah, 27/12/2026 : « Les
-- projets selectionnés pour PCDV 2027 et pour Clermont 2027 doivent être
-- ouvert pour tous les talents ».
--
-- S'ouvrent : la fiche (logline, personnages, moodboard, inspirations) et le
-- StoryPitch, comme le projet du CinéCrush de la semaine. Ne changent pas :
-- les noms de l'équipe et le contact (soleil), les PDF, et le StoryPitch
-- qu'un auteur adhérent réserve à certains métiers. Un CinéFan n'est pas un
-- talent : rien ne change pour lui.
--
-- Une sélection s'ouvre ou se referme par une ligne de cette table.
create table if not exists public.selections_ouvertes (
  libelle text primary key,
  ouverte_le timestamptz not null default now()
);
alter table public.selections_ouvertes enable row level security;
revoke all on public.selections_ouvertes from anon, authenticated;
insert into public.selections_ouvertes (libelle)
values ('PCDV 2027'), ('Clermont-Ferrand 2027')
on conflict do nothing;

create or replace function public.projet_ouvert_a_tous(p_project_id uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select auth.uid() is not null
     and exists (select 1 from public.project_selections s
                 join public.selections_ouvertes o on o.libelle = s.libelle
                 join public.projects p on p.id = s.project_id
                 where s.project_id = p_project_id and p.is_public)
     and exists (select 1 from public.profiles m
                 where m.id = auth.uid() and m.category is distinct from 'cinephile');
$$;
revoke all on function public.projet_ouvert_a_tous(uuid) from public, anon;
grant execute on function public.projet_ouvert_a_tous(uuid) to authenticated, service_role;

create or replace function public.projet_ouvert_ou_equipe(p_project_id uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.gravity_ouvertures o
                 where o.profile_id = auth.uid() and o.project_id = p_project_id)
      or exists (select 1 from public.project_co_authors c
                 where c.profile_id = auth.uid() and c.project_id = p_project_id)
      or exists (select 1 from public.cinecrush k
                 where k.project_id = p_project_id and k.semaine = public.dimanche_de_la_semaine())
      or public.projet_ouvert_a_tous(p_project_id);
$$;

create or replace function public.peut_voir_videopitch(p_project_id uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project_id
      and auth.uid() is not null
      and (
        p.owner_id = auth.uid()
        or public.is_admin()
        or exists (select 1 from public.project_co_authors c
                   where c.project_id = p.id and c.profile_id = auth.uid() and c.status = 'accepte')
        or (p.is_public
            and (exists (select 1 from public.gravity_ouvertures o
                         where o.profile_id = auth.uid() and o.project_id = p.id)
                 or public.projet_ouvert_a_tous(p.id))
            and public.projet_visible_pour_moi(p.owner_id, p.visible_pour))
        -- CinéCrush de la semaine (24/10) : gratuit pour tous les membres.
        or p.id = public.cinecrush_en_cours()
      )
  );
$$;

create or replace function public.films_proches_de_la_fiche(p_project uuid)
returns table(titre text, annee integer, realisateur text)
language sql stable security definer set search_path to 'public' as $$
  select c.titre, coalesce(f.annee_sortie, f.annee_agrement)::int, f.realisateur
    from projet_films_proches c
    join projects p on p.id = c.project_id
    left join films_cnc f on f.id = c.film_id
   where c.project_id = p_project
     and (
       p.owner_id = auth.uid()
       or public.is_admin()
       or (p.is_public and public.a_une_adhesion_active(auth.uid()))
       or public.projet_ouvert_a_tous(p.id)
     )
   order by c.created_at;
$$;
