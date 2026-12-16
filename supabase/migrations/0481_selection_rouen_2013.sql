-- Sélection du festival « Regards sur le cinéma du Monde » (Rouen) 2013, sur
-- les quatre fiches qui existent (Sarah, 16/12/2026 : « Oui, ajoute-la »).
-- « Ce qui reste » et « Gold and green » n'ont pas de fiche.
insert into public.project_selections (project_id, libelle)
select id, 'Rouen 2013' from public.projects
 where id in ('da14ec2a-2a33-4244-a975-b34931842171',
              '70a545d2-2396-4b1f-ba58-af46e965787a',
              '7f29a79f-6891-45b7-803b-d23a4c90a7d6',
              '3515d834-3634-4568-b8ba-bb2de9ffc248')
on conflict do nothing;
