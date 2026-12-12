-- Facture n° 1 de Lisa Chevret (06/05/2025, 10 fiches) et deux virements,
-- déposés par Sarah le 12/12/2026. payee_le = la date du virement.
-- Le virement de 45 € du 21/12/2025 (3 fiches) n'a pas sa facture ; quatre
-- fiches restent (Omerta, et trois de novembre 2025) : non cochées.
begin;
update public.anciennes_factures_lecteurs a
set lecteur = 'Lisa Chevret', reader_id = 'adc0991f-88ca-4b9b-9b20-2b7151671c86',
    nature = r.nature, annee = 2025, mois = r.mois
from (values ('facture-chevret-lisa-0605.doc', 'facture', 5),
             ('Virt LChevret Juin25.pdf', 'virement', 6),
             ('I_AvisDOperation_PDF.pdf', 'virement', 12)) r(fichier_nom, nature, mois)
where a.fichier_nom = r.fichier_nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = '2025-06-10', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.lecteur = 'Lisa Chevret' and a.nature = 'facture'
  and l.legacy_review_id in (22013,23444,23457,23452,23463,23498,23502,23472,23495,23573)
  and l.reader_legacy_id = 8830 and l.invoice_id is null and l.payee_le is null;
commit;
