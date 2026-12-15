-- CGUV, article 14 : médiateur de la consommation CM2C (Sarah, 15/12/2026 :
-- inscrite chez CM2C pour 3 ans, « Oui, mets-le »).
update public.legal_documents
   set content = replace(content,
         'En cas de litige, l''Utilisateur écrit d''abord à WeFilmGood pour chercher une solution amiable.',
         'En cas de litige, l''Utilisateur écrit d''abord à WeFilmGood pour chercher une solution amiable.' || E'\n' ||
         'Si aucun accord n''est trouvé, l''Utilisateur peut recourir gratuitement au médiateur de la consommation de WeFilmGood, dans un délai d''un an à compter de sa réclamation écrite : CM2C, 49 rue de Ponthieu, 75008 Paris, www.cm2c.net.'),
       updated_at = now()
 where slug = 'cguv' and content not like '%CM2C%';
