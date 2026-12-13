-- CGUV, article 18 : absence et annulation au ScénarioLab (13/12/2026, Sarah :
-- « Ajoute une règle pour l'absence au ScénarioLab », puis « Oui, mets-la »).
update public.legal_documents
   set content = replace(content,
         'Les places de participant et de spectateur sont vendues au prix affiché sur le Site.',
         'Les places de participant et de spectateur sont vendues au prix affiché sur le Site.' || E'\n' ||
         'Une place achetée n''est pas remboursée si le participant ou le spectateur est absent, en retard ou quitte l''atelier avant la fin. Si WeFilmGood annule ou reporte un atelier, l''acheteur choisit entre une place à la nouvelle date et le remboursement de sa place.'),
       updated_at = now()
 where slug = 'cguv' and content not like '%Une place achetée n''est pas remboursée%';
