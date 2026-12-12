-- Notes d'honoraires de Sara Renard (n° 20240501, 9 fiches, 135 € ;
-- n° 20250601, 3 fiches à 15 € et 25 à 20 €, 545 €) et leurs virements,
-- déposés par Sarah le 12/12/2026. « L'avocatier » = 23010, Elzéard et moi
-- (reconnu au texte de la fiche).
begin;
create temporary table rangement (nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('Note d%honoraires - Mai 2024.pdf', 'facture', 2024, 5, '2024-06-12', '{22959,22963,22916,22469,22975,22981,23010,23005,23017}'),
  ('Note d%honoraires - Juin 2025.pdf', 'facture', 2025, 6, '2025-06-29', '{23026,23023,23079,23103,23116,23136,23264,23224,23347,23180,23169,23214,23151,23396,23216,23473,23504,23513,23510,23550,23562,23477,23617,23474,23523,23486,23648,23597}'),
  ('Virt S Renard Juin24.pdf', 'virement', 2024, 6, null, '{}'),
  ('virt SRenard juin25.pdf', 'virement', 2025, 6, null, '{}'),
  ('RIB - Microentreprise Sara Renard.pdf', 'rib', null, null, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Sara Renard', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = '9d3d265d-ebe5-4997-a36c-5ea7e3938583'
from rangement r where a.fichier_nom like r.nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on a.fichier_nom like r.nom and a.lecteur = 'Sara Renard'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 9602
  and l.invoice_id is null and l.payee_le is null;
commit;
