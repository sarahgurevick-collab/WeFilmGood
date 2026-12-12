-- Facture de Cécile Fraboul (28/12/2021, 11 fiches, 165 €) et son virement
-- (06/01/2022), déposés par Sarah le 12/12/2026. Ses fiches sont rattachées à
-- l'ancien compte lecteur n° 899. « Section 2022 » = 21440, Lady Thatcher :
-- la facture couvre décembre 2021, où le site compte exactement 11 fiches.
begin;
update public.anciennes_factures_lecteurs
set lecteur = 'Cécile Fraboul', annee = 2022, mois = 1,
    reader_id = (select id from public.profiles where legacy_user_id = 899)
where lecteur is null and fichier_nom in ('Facture CFraboul janv22.pdf', 'Virt Cfraboul janv22.pdf');
update public.anciennes_factures_lecteurs set annee = 2021, mois = 12
where fichier_nom = 'Facture CFraboul janv22.pdf';
update public.legacy_reading_reports l set payee_le = '2022-01-06', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.fichier_nom = 'Facture CFraboul janv22.pdf'
  and l.legacy_review_id in (21440,21443,21454,21466,21526,21538,21575,21507,21549,21578,21532)
  and l.reader_legacy_id = 899 and l.invoice_id is null and l.payee_le is null;
commit;
