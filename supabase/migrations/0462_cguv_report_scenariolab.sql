-- CGUV, article 18 : report d'une place de participant au ScénarioLab
-- (13/12/2026, Sarah : « Ajoute le report si le participant prévient 7 jours avant »).
update public.legal_documents
   set content = replace(content,
         'ou quitte l''atelier avant la fin.',
         'ou quitte l''atelier avant la fin. Toutefois, le participant qui prévient au moins 7 jours avant l''atelier peut reporter sa place sur un autre atelier.'),
       updated_at = now()
 where slug = 'cguv' and content not like '%prévient au moins 7 jours%';
