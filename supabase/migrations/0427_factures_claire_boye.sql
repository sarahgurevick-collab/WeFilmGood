-- Factures et virements de Claire Boyé, déposés par Sarah le 12/12/2026.
-- payee_le = la date du virement. Les 70 titres suivent l'ordre de ses 70
-- premières fiches. « Cœurs égarés » = 23663, La nuit sous la peau.
begin;
update public.anciennes_factures_lecteurs a
set lecteur = 'claire boyé', reader_id = '11326b09-f12c-49df-a7c3-5c30f5bb5de3',
    nature = r.nature, annee = 2025, mois = r.mois
from (values ('Facture Wefilmgood_CBOY%JUIN.pdf', 'facture', 6),
             ('Facture Wefilmgood_CBOY%DECEMBRE%.pdf', 'facture', 12),
             ('Virt CBoye Sept25.pdf', 'virement', 9),
             ('I_AvisDOperation_PDF.pdf', 'virement', 12)) r(nom, nature, mois)
where a.fichier_nom like r.nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from (values (6, date '2025-09-18', array[21999,22077,22149,22165,22233,22238,22276,22603,22703,22805,22883,22829,22998,23018,23098,23153,23160,23300,23199,23220,23211,23283,23273,23315,23339,23321,23344,23364,23353,23365,23295,23351,23354,23381,23385,23391,23410,23369,23425,23432,23509,23507,23615,23625,23609,23649,23636,23642,23467,23593]),
             (12, date '2025-12-21', array[23512,23551,23476,23663,23536,23668,23665,23590,23652,23773,23775,23777,23793,23835,23846,23823,23880,23894,23899,23920])) r(mois, payee, fiches)
join public.anciennes_factures_lecteurs a
  on a.lecteur = 'claire boyé' and a.nature = 'facture' and a.mois = r.mois
where l.legacy_review_id = any (r.fiches)
  and l.reader_legacy_id = 9026 and l.invoice_id is null and l.payee_le is null;
commit;
