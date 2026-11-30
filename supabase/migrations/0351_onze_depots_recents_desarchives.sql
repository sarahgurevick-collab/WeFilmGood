-- Les 11 projets déposés après le 15/11 sans demande de lecture (liste de
-- 0349) ne doivent pas être archivés (Sarah, 30/11/2026 : « Ceux-là ne doivent
-- pas être archivés »). Leurs scénarios et documents déposés depuis le 15/11
-- redeviennent visibles de l'auteur, jusqu'au paiement de la lecture (0350).

update public.project_files
   set archive_maison = false
 where kind in ('scenario', 'document')
   and archive_maison
   and uploaded_at > '2026-11-15'
   and project_id in (
     '693ae570-d50c-41a7-84a5-e18e94ed187a', -- PALIMPSESTE
     'b1ed28cb-77f9-4eb1-a6e4-1673e9a82db8', -- L'étoile filante
     '068b0940-36e0-4ee1-a4f2-7fe4a449c5d7', -- PARIS CODE BARRE
     'c15231e4-ffa0-4786-a8a4-c09977cf2117', -- LES MAINS
     '3862a75c-68d9-48e2-83f1-db8daa135f8e', -- Hadji
     'b5af43ae-aa77-4a69-8876-9f23c51ef9a7', -- Le Bracelet
     '486adfb0-35c4-41ea-89f1-a4c834b497c5', -- Un feu dans le désert
     '4c108de6-61cb-4f5b-8ad6-6e80b6c20436', -- Le Système
     '66bba31a-39a8-4c3d-89aa-ebc2e6586f19', -- Les Héroïques
     '02dc8956-cc75-4b5c-92ac-f8f10874c539', -- Behave
     '10c238c8-0864-4659-be13-d3c7e8ee1b15'  -- Roméo et Juliette... et Arthur
   );
