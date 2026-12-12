-- Facture et virement (une capture d'écran) d'Olivier Borel, déposés par Sarah
-- le 12/12/2026. payee_le = la date du virement, 10/04/2026.
begin;
update public.anciennes_factures_lecteurs
set lecteur = 'Olivier Borel', reader_id = '1197929b-44bb-4c07-8fd7-cefddf15bd33',
    nature = case when fichier_nom like 'Capture%' then 'virement' when fichier_nom like 'iban%' then 'rib' else 'facture' end,
    annee = case when fichier_nom like 'iban%' then null else 2026 end,
    mois = case when fichier_nom like 'iban%' then null else 4 end
where lecteur is null
  and (fichier_nom like 'Capture d%2026-04-10%' or fichier_nom like 'iban_M_OLIVIER_BOREL%' or fichier_nom like 'note honoraires n%Olivier BOREL.pdf');
update public.legacy_reading_reports l set payee_le = '2026-04-10', ancienne_facture_id = a.id
from public.anciennes_factures_lecteurs a
where a.lecteur = 'Olivier Borel' and a.nature = 'facture'
  and l.legacy_review_id in (24114,24128,24117,24143,24187,24334,24134,24324,24222,24175,24250,24297)
  and l.reader_legacy_id = 12664 and l.invoice_id is null and l.payee_le is null;
commit;
