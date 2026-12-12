-- Facture n° 1 de Solweig Cicuto (02/11/2023, 10 lectures, 150 €), envoyée par
-- Sarah le 12/12/2026. Les dix titres correspondent à ses dix premières fiches :
-- 22427, 22436, 22443, 22459, 22468, 22471, 22476, 22452, 22474, 22487.
-- Son virement manque : les fiches ne sont pas cochées payées.
insert into public.anciennes_factures_lecteurs
  (lecteur, reader_id, annee, mois, fichier, fichier_nom, empreinte, nature)
values ('Solweig Cicuto', 'b12da98e-2da5-4626-8b95-dab0fecd4abc', 2023, 11,
  'd8f1bdb86ff33314.doc', 'Facture WFG n°1 Sept Octobre 23.doc',
  'd8f1bdb86ff3331413fcb7252f36ffdf2853620870dba2f2bb81c773698a6c9f', 'facture')
on conflict (empreinte) do nothing;
