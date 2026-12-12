-- Note d'honoraires d'Aline Crétinoir du 27/03/2023 (10 lectures, 150 €),
-- envoyée par Sarah le 12/12/2026. Les dix titres sont ses dix premières fiches :
-- 21943, 21948, 21993, 22016, 22073, 22091, 22056, 22123, 22195, 22235.
-- Son virement manque : les fiches ne sont pas cochées payées.
insert into public.anciennes_factures_lecteurs
  (lecteur, reader_id, annee, mois, fichier, fichier_nom, empreinte, nature)
values ('Aline Crétinoir', 'b40b1eeb-59dc-4bb2-8ece-7c7efe611e51', 2023, 3,
  '63dddf045d4b6b3e.pdf', 'Note d''honoraire lecture Aline Crétinoir.pdf',
  '63dddf045d4b6b3e572fca8dd27335b659cfad5ff13541c13c39742a7f25afa7', 'facture')
on conflict (empreinte) do nothing;
