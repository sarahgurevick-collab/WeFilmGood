-- CGUV, article 17 : l'avoir n'est pas remboursable (13/12/2026, Sarah :
-- « Ajoute que l'avoir n'est pas remboursable »).
update public.legal_documents
   set content = replace(content,
         'Il ne se déduit pas du prix de l''Adhésion.',
         'Il ne se déduit pas du prix de l''Adhésion et n''est pas remboursable.'),
       updated_at = now()
 where slug = 'cguv' and content like '%Il ne se déduit pas du prix de l''Adhésion.%';
