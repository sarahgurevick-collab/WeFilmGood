-- CinéCrush : le premier message offert à l'adhérent ne va qu'au porteur du projet
-- (11/12/2026, Sarah : « Oui, porteur seul » — un comédien connu ou un producteur de
-- l'équipe n'a pas à recevoir ces messages ; le CinéCrush sert le porteur).
-- Les écrans ne proposaient déjà que le porteur ; la règle de la base ne regardait pas
-- le destinataire. Tout le reste de la fonction est inchangé (0316).
create or replace function public.peut_ecrire_sur_projet(p_project_id uuid, p_destinataire uuid)
 returns text
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select case
    when auth.uid() is null then 'non'
    when public.is_admin() then 'oui'
    -- Le porteur répond librement.
    when exists (select 1 from public.projects pr where pr.id = p_project_id and pr.owner_id = auth.uid()) then 'oui'
    -- Projet ouvert avec un soleil : sans limite.
    when exists (select 1 from public.gravity_ouvertures o
                 where o.profile_id = auth.uid() and o.project_id = p_project_id) then 'oui'
    -- L'autre m'a écrit sur ce projet : la conversation continue.
    when exists (select 1 from public.project_messages m
                 where m.project_id = p_project_id and m.sender_id = p_destinataire and m.recipient_id = auth.uid()) then 'oui'
    -- J'ai déjà écrit, sans réponse : un seul message.
    when exists (select 1 from public.project_messages m
                 where m.project_id = p_project_id and m.sender_id = auth.uid() and m.recipient_id = p_destinataire) then 'attendre'
    -- CinéCrush de la semaine, pour un adhérent : le premier message, au porteur seulement.
    when public.cinecrush_ouvert_pour_moi(p_project_id)
         and exists (select 1 from public.projects pr where pr.id = p_project_id and pr.owner_id = p_destinataire) then 'oui'
    -- Le match d'un de mes projets, pour un adhérent : le premier message (23/11).
    when public.a_une_adhesion_active(auth.uid()) and exists (
           select 1 from public.projets_matchs pm
             join public.projects mien on mien.id = pm.project_id
            where mien.owner_id = auth.uid() and pm.match_id = p_project_id) then 'oui'
    else 'non'
  end;
$function$;
