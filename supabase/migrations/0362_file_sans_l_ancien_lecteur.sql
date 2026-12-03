-- File « Projets en attente » (03/12/2026, Sarah, « Boss Daddy ») : un projet
-- déjà lu qui repaie une nouvelle analyse revenait dans la file avec, dans la
-- colonne du lecteur, le nom du lecteur de la lecture PRÉCÉDENTE (« Fiche
-- rendue »). Sarah a cru à une erreur d'attribution.
--
-- Désormais, si la dernière mission est une fiche rendue AVANT le dernier
-- paiement, la colonne reste vide (« sans_lecteur ») jusqu'à l'attribution.
-- L'ancien lecteur reste visible dans « Déjà vu par ». Rien d'autre ne change.

CREATE OR REPLACE FUNCTION public.admin_pending_projects()
 RETURNS TABLE(project_id uuid, author_name text, author_email text, title text, format project_format, language text, submitted_at timestamp with time zone, current_reader_id uuid, current_reader_name text, reader_refusal_count integer, reading_status text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select
    p.id,
    author.full_name,
    au.email,
    p.title,
    p.format,
    p.language,
    coalesce(
      (select max(d.paid_at) from public.lecture_demandes d where d.project_id = p.id and d.status = 'payee'),
      p.created_at
    ),
    la.reader_id,
    reader.full_name,
    p.reader_refusal_count,
    coalesce(la.status::text, 'sans_lecteur')
  from public.projects p
  join public.profiles author on author.id = p.owner_id
  join auth.users au on au.id = p.owner_id
  left join lateral (
    select d.reader_id, d.status
    from (
      select a.reader_id, a.status, a.assigned_at, a.responded_at
      from public.reading_assignments a
      where a.project_id = p.id
      order by a.assigned_at desc
      limit 1
    ) d
    where not (
      d.status = 'rendue'
      and coalesce(d.responded_at, d.assigned_at) < (
        select max(ld.paid_at) from public.lecture_demandes ld
        where ld.project_id = p.id and ld.status = 'payee')
    )
  ) la on true
  left join public.profiles reader on reader.id = la.reader_id
  where public.is_admin()
    and (
      (p.status in ('depose', 'en_lecture')
        and exists (select 1 from public.lecture_demandes d where d.project_id = p.id and d.status = 'payee'))
      or (p.status in ('labellise', 'lecture_terminee_non_labellise')
        and exists (
          select 1 from public.lecture_demandes d
          where d.project_id = p.id and d.status = 'payee'
            and not exists (
              select 1 from public.legacy_reading_reports l
              where l.project_id = p.id and l.statut = 2 and l.read_at >= d.paid_at)
            and not exists (
              select 1 from public.reading_reports r
              where r.project_id = p.id and r.admin_validated_at >= d.paid_at)
            and not exists (
              select 1 from public.reading_report_publications pub
              join public.reading_reports r on r.id = pub.reading_report_id
              where r.project_id = p.id and pub.published_at >= d.paid_at)
        ))
    )
  order by 7 asc;
$function$;
