-- Virement de Florian Beaume (150 €, 10/11/2021), déposé par Sarah le
-- 12/12/2026, sans sa facture. 150 € = 10 fiches, et Florian en avait rendu
-- exactement 10 à cette date : non cochées tant que la facture manque.
update public.anciennes_factures_lecteurs
set lecteur = 'Florian Beaume', nature = 'virement', annee = 2021, mois = 11,
    reader_id = '56221423-e523-42a5-a1e4-1b7a5d375f1a'
where fichier_nom = 'Virt F Beaume Nov 21.pdf' and lecteur is null;
