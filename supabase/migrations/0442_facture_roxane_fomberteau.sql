-- Note d'honoraires de Roxane Fomberteau (09/12/2026, 9 fiches, 135 €) et son
-- virement du 11/12/2026, déposés par Sarah le 12/12/2026 : cinq fiches de
-- l'ancien site et quatre du nouveau, facturées hors du site.
begin;
update public.anciennes_factures_lecteurs
set lecteur = 'Roxane Perrin Fomberteau', annee = 2026, mois = 12,
    reader_id = '74ce7b10-3b61-434d-9a5d-a8e88fe79183'
where lecteur is null
  and fichier_nom in ('Note honoraires Roxane Fomberteau dec26 2.pdf', 'I_AvisDOperation_PDF.pdf');
update public.legacy_reading_reports l set payee_le = '2026-12-11', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.lecteur = 'Roxane Perrin Fomberteau' and a.nature = 'facture'
  and l.legacy_review_id in (24589,24586,24594,24629,24697)
  and l.reader_legacy_id = 14216 and l.invoice_id is null and l.payee_le is null;
update public.reading_reports r
set payment_status = 'payee', paid_at = '2026-12-11', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.lecteur = 'Roxane Perrin Fomberteau' and a.nature = 'facture'
  and r.reader_id = '74ce7b10-3b61-434d-9a5d-a8e88fe79183'
  and r.invoice_id is null and r.payment_status = 'due'
  and r.id in ('854a551e-9984-47a4-b53b-8ae5bcf6a6fe', 'be9cb9d8-640f-469a-b119-5937ba46ee44',
               'cb4d9c96-477e-457f-b5b1-aeb8f53ebc69', 'bf254bff-1da9-4c89-be93-4c2c4e8c7e10');
commit;
