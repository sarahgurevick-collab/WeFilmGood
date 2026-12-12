-- Factures de Sylvie-Noëlle Thiphonet (01/2021 : 20 fiches, 300 € ; 01/2025 :
-- 25 fiches, 375 € ; 01/2026 : 26 fiches, 390 €) et leurs virements, déposés
-- par Sarah le 12/12/2026. Deux projets ont changé de titre, reconnus au texte
-- de la fiche : « Lisa 15 » = 21190 Fragile, « Enfants les chemins croisés » =
-- 21237 Neosis. Le virement de juillet 2024 (150 €) n'a pas sa facture.
begin;
create temporary table rangement (nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('Facturation SN THIPHONET 15 Mars 2021(1).pdf', 'facture', 2021, 3, '2021-03-21', '{20966,21025,21045,20951,21033,21008,20977,20955,20928,20919,20869,20865,20839,21153,21190,21209,21194,21226,21184,21237}'),
  ('Facturation sc%narios %valu%s par Sylvie-No%lle THIPHONET 26 mai 2025.pdf', 'facture', 2025, 5, '2025-06-10', '{23219,23248,23252,23182,23308,23138,23210,23198,23191,23289,23267,23393,23316,23453,23459,23454,23462,23466,23497,23604,23616,23577,23532,23647,23588}'),
  ('2026 Facturation We Film Good SN THIPHONET 23 mars 2026.pdf', 'facture', 2026, 3, '2026-04-19', '{23811,23827,23821,23849,23815,23861,23810,23887,24129,24126,24135,24142,24151,24156,24166,24181,24193,24262,24194,24332,24203,24265,24285,24214,24229,24331}'),
  ('virtSNTiohonet Mars21.pdf', 'virement', 2021, 3, null, '{}'),
  ('Virt MN Tiphonet juil24.pdf', 'virement', 2024, 7, null, '{}'),
  ('Virt SNTiphonet Juin25.pdf', 'virement', 2025, 6, null, '{}'),
  ('virt SN Thiphonet av26.pdf', 'virement', 2026, 4, null, '{}'),
  ('RIB SN THIPHONET.pdf', 'rib', null, null, null, '{}');
update public.anciennes_factures_lecteurs a
set lecteur = 'Sylvie-Noëlle Thiphonet', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = '4fef6509-f542-4209-80d7-749dc7dbbc66'
from rangement r where a.fichier_nom like r.nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on a.fichier_nom like r.nom and a.lecteur = 'Sylvie-Noëlle Thiphonet'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 2859
  and l.invoice_id is null and l.payee_le is null;
commit;
