-- CGUV, article 15 : le match entre projets parmi ce que donne l'Adhésion
-- (12/12/2026, Sarah : « article 15 rajouter "Le match entre projets" sans
-- préciser combien ni durée. Car ce sont des choses que l'on va affiner à
-- l'utilisation »). La date de mise à jour sert de version aux acceptations (0407).
update public.legal_documents
   set content = replace(content,
         'envoyer le StoryPitch de ses Projets, et connaître ses matchs CinéMatch.',
         'envoyer le StoryPitch de ses Projets, connaître ses matchs CinéMatch, et le match entre projets.'),
       updated_at = now()
 where slug = 'cguv'
   and content like '%envoyer le StoryPitch de ses Projets, et connaître ses matchs CinéMatch.%';
