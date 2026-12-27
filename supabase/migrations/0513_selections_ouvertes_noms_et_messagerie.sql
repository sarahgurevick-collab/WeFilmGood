-- Suite de 0512 — Sarah, 27/12/2026 : « Pour ces 2 sélections, tout est
-- ouvert, la messagerie aussi ». Un projet d'une sélection ouverte se
-- comporte, pour tout talent, comme un projet ouvert avec un soleil : noms et
-- photos de l'équipe, profils de l'équipe, message au porteur et à l'équipe.
-- Le porteur sans adhésion peut lire et répondre sur ce projet.

create or replace function public.projets_ouverts_a_tous()
returns setof uuid language sql stable security definer set search_path to 'public' as $$
  select distinct s.project_id
    from public.project_selections s
    join public.selections_ouvertes o on o.libelle = s.libelle
   where public.projet_ouvert_a_tous(s.project_id);
$$;
revoke all on function public.projets_ouverts_a_tous() from public, anon;
grant execute on function public.projets_ouverts_a_tous() to authenticated, service_role;

create or replace function public.projet_ouvert_par_soleil(p_projet uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.gravity_ouvertures o
                 where o.profile_id = auth.uid() and o.project_id = p_projet)
      or public.projet_ouvert_a_tous(p_projet);
$$;

create or replace function public.profil_ouvert_par_soleil(p_membre uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.soleil_profils s
                 where s.profile_id = auth.uid() and s.membre_id = p_membre)
      or exists (select 1 from public.gravity_ouvertures o
                 join public.projects p on p.id = o.project_id
                 where o.profile_id = auth.uid()
                   and (p.owner_id = p_membre
                        or exists (select 1 from public.project_co_authors c
                                   where c.project_id = p.id and c.profile_id = p_membre and c.status = 'accepte')))
      or exists (select 1 from public.selections_ouvertes o
                 join public.project_selections s on s.libelle = o.libelle
                 join public.projects p on p.id = s.project_id
                 where (p.owner_id = p_membre
                        or exists (select 1 from public.project_co_authors c
                                   where c.project_id = p.id and c.profile_id = p_membre and c.status = 'accepte'))
                   and public.projet_ouvert_a_tous(p.id));
$$;

CREATE OR REPLACE FUNCTION public.equipe_projet(p_project_id uuid)
 RETURNS TABLE(profile_id uuid, nom text, role text, avatar_url text, est_auteur boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with droit as (
    select auth.uid() is not null and (
      is_admin()
      or exists (select 1 from public.gravity_ouvertures o where o.profile_id = auth.uid() and o.project_id = p_project_id)
      or exists (select 1 from public.projects p where p.id = p_project_id and p.owner_id = auth.uid())
      or exists (select 1 from public.project_co_authors c
                 where c.project_id = p_project_id and c.profile_id = auth.uid() and c.status = 'accepte')
      or public.cinecrush_ouvert_pour_moi(p_project_id)
      or public.match_ouvert_pour_moi(p_project_id)
      or public.projet_ouvert_a_tous(p_project_id)
    ) as voit_les_noms
  )
  select pr.id,
         case when (select voit_les_noms from droit) or pr.id = auth.uid()
              then coalesce(nullif(btrim(pr.display_name), ''), pr.full_name) end,
         (select string_agg(r.label_fr, ' · ' order by r.position) from public.profile_roles x
          join public.roles r on r.slug = x.role_slug
          where x.profile_id = pr.id),
         pr.avatar_url,
         true
  from public.projects p
  join public.profiles pr on pr.id = p.owner_id
  where p.id = p_project_id and auth.uid() is not null
  union all
  select pr.id,
         case when (select voit_les_noms from droit) or pr.id = auth.uid()
              then coalesce(nullif(btrim(pr.display_name), ''), pr.full_name) end,
         r.label_fr,
         pr.avatar_url,
         false
  from public.project_co_authors c
  join public.profiles pr on pr.id = c.profile_id
  left join public.roles r on r.slug = c.role_slug
  where c.project_id = p_project_id
    and c.status = 'accepte'
    and coalesce(nullif(btrim(pr.display_name), ''), nullif(btrim(pr.full_name), '')) is not null
    and auth.uid() is not null;
$function$;

CREATE OR REPLACE FUNCTION public.peut_ecrire_sur_projet(p_project_id uuid, p_destinataire uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when auth.uid() is null then 'non'
    when public.is_admin() then 'oui'
    -- Le porteur répond librement.
    when exists (select 1 from public.projects pr where pr.id = p_project_id and pr.owner_id = auth.uid()) then 'oui'
    -- Projet ouvert avec un soleil : sans limite.
    when exists (select 1 from public.gravity_ouvertures o
                 where o.profile_id = auth.uid() and o.project_id = p_project_id) then 'oui'
    -- Sélection ouverte à tous les talents (27/12) : comme un soleil.
    when public.projet_ouvert_a_tous(p_project_id) then 'oui'
    -- L'autre m'a écrit sur ce projet : la conversation continue.
    when exists (select 1 from public.project_messages m
                 where m.project_id = p_project_id and m.sender_id = p_destinataire and m.recipient_id = auth.uid()) then 'oui'
    -- J'ai déjà écrit, sans réponse : un seul message.
    when exists (select 1 from public.project_messages m
                 where m.project_id = p_project_id and m.sender_id = auth.uid() and m.recipient_id = p_destinataire) then 'attendre'
    -- CinéCrush de la semaine, pour un adhérent : le premier message, au porteur seulement.
    when public.cinecrush_ouvert_pour_moi(p_project_id)
         and exists (select 1 from public.projects pr where pr.id = p_project_id and pr.owner_id = p_destinataire) then 'oui'
    -- Le match offert du mois ouvre la fiche comme un soleil (0446) : il passe par la règle du projet ouvert, plus haut.
    else 'non'
  end;
$function$;
