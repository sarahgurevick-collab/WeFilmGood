-- CGUV, article 19 : le titre « Producteurs » devient « Consultation des
-- Projets », l'article visant aussi les auteurs et les talents (13/12/2026,
-- Sarah : « Article 19 : mets "Consultation des Projets" comme titre »).
update public.legal_documents
   set content = replace(content, 'Article 19 – Producteurs', 'Article 19 – Consultation des Projets'),
       updated_at = now()
 where slug = 'cguv' and content like '%Article 19 – Producteurs%';
