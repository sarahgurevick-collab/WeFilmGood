-- Mes messages sans adhésion (21/12, Sarah) : un seul bouton en haut, les
-- messages non lus en tête de liste. La vue dit donc si chaque message a
-- été lu (la colonne est ajoutée à la fin : la vue garde les autres).
create or replace view public.mes_messages_recus with (security_invoker = false) as
  select m.id, m.project_id, p.title as project_title, m.objet, m.sender_id,
    case when public.a_une_adhesion_active(m.recipient_id) then coalesce(sp.display_name, sp.full_name) end as sender_name,
    m.created_at,
    case when public.a_une_adhesion_active(m.recipient_id) then m.body end as body,
    not public.a_une_adhesion_active(m.recipient_id) as verrouille,
    m.read_at is null as non_lu
  from public.project_messages m
  left join public.projects p on p.id = m.project_id
  join public.profiles sp on sp.id = m.sender_id
  where m.recipient_id = auth.uid()
  order by m.created_at desc;
grant select on public.mes_messages_recus to authenticated;
