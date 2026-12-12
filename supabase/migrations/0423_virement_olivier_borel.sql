-- L'avis de virement d'Olivier Borel en PDF (10/04/2026), même virement que la
-- capture d'écran déjà rangée (0422). Déposé par Sarah le 12/12/2026.
update public.anciennes_factures_lecteurs
set lecteur = 'Olivier Borel', reader_id = '1197929b-44bb-4c07-8fd7-cefddf15bd33',
    nature = 'virement', annee = 2026, mois = 4
where fichier_nom = 'virt OBorel av26.pdf' and lecteur is null;
