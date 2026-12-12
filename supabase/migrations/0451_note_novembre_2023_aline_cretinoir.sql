-- Note d'honoraires d'Aline Crétinoir du 21/11/2023 (10 lectures, 150 €),
-- envoyée par Sarah le 12/12/2026. Les dix titres sont les dix fiches suivantes :
-- 22265, 22373, 22394, 22433, 22439, 22448, 22465, 22483, 22496, 22513.
-- Son virement manque : les fiches ne sont pas cochées payées.
insert into public.anciennes_factures_lecteurs
  (lecteur, reader_id, annee, mois, fichier, fichier_nom, empreinte, nature)
values ('Aline Crétinoir', 'b40b1eeb-59dc-4bb2-8ece-7c7efe611e51', 2023, 11,
  '0a16eef148e2bf4b.pdf', 'Facture Aline Crétinoir.pdf',
  '0a16eef148e2bf4bd09ff2409c695d3a2c558be5555a203a000e9e5ed8dfdc54', 'facture')
on conflict (empreinte) do nothing;
