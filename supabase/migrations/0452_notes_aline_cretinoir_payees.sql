-- Note d'honoraires d'Aline Crétinoir du 01/03/2024 (10 lectures, 150 €),
-- envoyée par Sarah le 12/12/2026, et ses trois notes de 2023-2024 cochées
-- payées (Sarah, 12/12 : « les notes sont payées »). Virements non retrouvés :
-- la date de paiement posée est celle de la note, faute de mieux.
-- Le dixième titre de mars 2024, « 13 juillet » (projet 4690 de WFG 1, retiré
-- depuis), n'a aucune fiche d'Aline : la seule (22431) est d'un autre lecteur.
begin;
insert into public.anciennes_factures_lecteurs
  (lecteur, reader_id, annee, mois, fichier, fichier_nom, empreinte, nature)
values ('Aline Crétinoir', 'b40b1eeb-59dc-4bb2-8ece-7c7efe611e51', 2024, 3,
  '7021572dec55d18c.pdf', 'Aline Crétinoir note d''honoraires.pdf',
  '7021572dec55d18c31dba83735dde7119829d59560d6e3fd4ec2f4a8176ca6c3', 'facture')
on conflict (empreinte) do nothing;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from (values
  ('63dddf045d4b6b3e.pdf', date '2023-03-27', '{21943,21948,21993,22016,22073,22091,22056,22123,22195,22235}'::int[]),
  ('0a16eef148e2bf4b.pdf', date '2023-11-21', '{22265,22373,22394,22433,22439,22448,22465,22483,22496,22513}'::int[]),
  ('7021572dec55d18c.pdf', date '2024-03-01', '{22785,22760,22616,22696,22652,22575,22602,22590,22557}'::int[])
) r(fichier, payee, fiches)
join public.anciennes_factures_lecteurs a on a.fichier = r.fichier
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 8892
  and l.invoice_id is null and l.payee_le is null;
commit;
