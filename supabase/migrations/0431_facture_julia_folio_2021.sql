-- Note d'honoraires de Julia Folio du 05/11/2021 (9 fiches à 20 €, 180 €) et
-- virement du 11/11/2021, de 200 € : 20 € de plus que la note.
-- « The Olympic survival » = 20866, L'Olympie en sursis.
begin;
update public.anciennes_factures_lecteurs
set lecteur = 'Julia Folio', reader_id = '033cb047-d213-4929-80d8-995dac09e792',
    annee = 2021, mois = 11
where lecteur is null
  and (fichier_nom like 'note d%honoraires .pdf' or fichier_nom = 'Virt J.Folio Nov 21.pdf');
update public.legacy_reading_reports l set payee_le = '2021-11-11', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.lecteur = 'Julia Folio' and a.nature = 'facture' and a.annee = 2021
  and l.legacy_review_id in (20817,20823,20837,20866,20936,20994,21101,21134,21347)
  and l.reader_legacy_id = 2741 and l.invoice_id is null and l.payee_le is null;
commit;
