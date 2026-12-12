-- Dernière note d'honoraires de Julia Folio (06/01/2025, 9 fiches à 20 €) et
-- son virement (180 €, 20/01/2025), déposés par Sarah le 12/12/2026.
-- Deux lignes sans fiche à son nom sur le site : « Foi & rédemption 2 » et
-- « Stupid love song ».
begin;
update public.anciennes_factures_lecteurs
set lecteur = 'Julia Folio', reader_id = '033cb047-d213-4929-80d8-995dac09e792',
    annee = 2025, mois = 1
where lecteur is null
  and (normalize(fichier_nom, NFC) like 'dernière note d%honoraires%' or fichier_nom = 'Virt J Folio jan25.pdf');
update public.legacy_reading_reports l set payee_le = '2025-01-20', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.lecteur = 'Julia Folio' and a.nature = 'facture'
  and l.legacy_review_id in (21896,21893,21895,21918,22023,22106,22196)
  and l.reader_legacy_id = 2741 and l.invoice_id is null and l.payee_le is null;
commit;
