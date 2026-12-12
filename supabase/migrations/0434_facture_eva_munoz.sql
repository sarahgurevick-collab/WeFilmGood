-- Note d'honoraires n° 4 d'Eva Munoz (12/05/2021, 10 fiches, 150 €) et son
-- virement du 10/07/2021, déposés par Sarah le 12/12/2026.
begin;
update public.anciennes_factures_lecteurs
set lecteur = 'Eva MUNOZ', reader_id = '3ecd5790-834a-4321-8e05-1288fc924fb2',
    annee = 2021, mois = case when nature = 'virement' then 7 else 5 end
where lecteur is null
  and (fichier_nom like 'NOTE D_HONORAIRE_WEFILMGOOD_EVAMUNOZ_20210512.pdf' or fichier_nom = 'Virt E.Munoz Juillet21 .pdf');
update public.legacy_reading_reports l set payee_le = '2021-07-10', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.lecteur = 'Eva MUNOZ' and a.nature = 'facture'
  and l.legacy_review_id in (20993,21102,21085,20921,21156,21197,21239,21233,21266,21318)
  and l.reader_legacy_id = 4103 and l.invoice_id is null and l.payee_le is null;
commit;
