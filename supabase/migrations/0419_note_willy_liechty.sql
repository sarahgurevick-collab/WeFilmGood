-- « Note d'honoraires lecture.doc » de Willy Liechty (30/03/2018, 7 fiches,
-- 105 €, sans aucun titre), déposée par Sarah le 12/12/2026 : sans doute le
-- modèle de sa facture du 25/04/2018 (mêmes 7 fiches, 105 €), déjà rangée.
-- Aucune fiche n'y est reliée.
update public.anciennes_factures_lecteurs
set lecteur = 'willy LIECHTY', annee = 2018, mois = 3,
    reader_id = '8224dfa8-d815-4129-94fe-5b3a4da5380a'
where fichier_nom = 'Note d''honoraires lecture.doc' and lecteur is null;
