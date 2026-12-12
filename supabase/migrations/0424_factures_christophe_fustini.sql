-- =====================================================================
-- Factures et virements de Christophe Fustini, déposés par Sarah le
-- 12/12/2026. payee_le = la date du virement.
--
-- Ses notes numérotent les lectures de 49 à 430 dans l'ordre où il les a
-- rendues : les titres qui ont changé depuis se retrouvent par leur rang
-- (85 L'œil du corbeau = La danse des yeux, 127 = Daddy issue, 134 Soupe
-- d'anniversaire = « - », 138 Elle et 209 La mante religieuse = Sous la
-- surface, 139 = Passage, 159 = Le rêve silencieux d'Asha, 161 = Les larmes
-- d'Électre, 215 = La corde au cou, 279 = À en perdre la voix).
--
-- Trois lectures facturées n'ont pas de fiche à son nom : 194 Vivante (au nom
-- de Yann Kerloch), 396 L'écho de l'absence (au nom de Céleste Langrée, mais
-- signée Christophe), 398 Rien ne va plus.
--
-- NON cochée : la note du 02/11/2026 (351 à 390, 600 €). Un seul virement de
-- 600 € (11/12/2026), attribué à celle du 01/12/2026, la plus proche.
-- =====================================================================
begin;
create temporary table rangement (fichier_nom text, nature text, annee integer, mois integer, payee date, fiches integer[]) on commit drop;
insert into rangement values
  ('Note d_honoraires Lecture 06-2024 - 37 fiches - Christophe Fustini.pdf', 'facture', 2024, 6, '2024-06-12', '{22789,22797,22818,22822,22830,22835,22846,22855,22885,22903,22936,22968,22831,22869,22905,22939,22843,22859,22952,22909,22918,22910,22929,22953,22868,22947,22844,22941,22865,22926,22969,22900,22964,22911,22806,22994,23019}'),
  ('Note d_honoraires Lecture 11-2024 - 38 fiches - Christophe Fustini.pdf', 'facture', 2024, 11, '2024-11-23', '{23028,23044,23084,23089,23094,23101,23099,23105,23109,23127,23131,23140,23145,23142,23149,23161,23166,23175,23194,23209,23229,23247,23238,23254,23262,23269,23257,23285,23298,23307,23327,23358,23179,23185,23187,23195,23222,23332}'),
  ('Note d_honoraires Lecture 12-2024 - 26 fiches - Christophe Fustini.pdf', 'facture', 2025, 1, '2025-01-20', '{23235,23201,23162,23206,23107,23114,23397,23399,23317,23318,23323,23328,23326,23367,23403,23374,23357,23288,23409,23341,23382,23376,23338,23119,23292,23348}'),
  ('Note d_honoraires Lecture 04-2025 - 40 fiches - Christophe Fustini.pdf', 'facture', 2025, 4, '2025-04-16', '{23440,23470,23479,23481,23480,23482,23499,23508,23520,23488,23531,23576,23600,23629,23522,23640,23500,23606,23557,23643,23552,23603,23638,23526,23591,23635,23530,23542,23580,23566,23559,23558,23555,23553,23669,23661,23491,23554,23626,23434}'),
  ('Note d_honoraires Lecture 06-2025 - 9 fiches - Christophe Fustini.pdf', 'facture', 2025, 6, '2025-07-02', '{23671,23673,23613,23622,23544,23680,23682,23697}'),
  ('Note d_honoraires Lecture 10-11-2025 - 40 fiches - Christophe Fustini.doc', 'facture', 2025, 11, '2025-11-17', '{23721,23718,23712,23738,23748,23754,23766,23762,23769,23761,23768,23798,23813,23820,23828,23841,23847,23817,23826,23834,23844,23853,23845,23842,23829,23822,23860,23870,23875,23873,23877,23879,23885,23886,23902,23910,23918,23927,23953,23995}'),
  ('Note d_honoraires Lecture 11-12-2025 - 36 fiches - Christophe Fustini.pdf', 'facture', 2026, 1, '2026-01-13', '{23926,24028,23983,24022,24010,24038,24032,24040,24013,24050,23923,23943,23989,23988,23950,23954,23981,23964,24003,23948,23971,23933,23978,24011,23970,23967,23946,24059,24060,23961,23919,24063,23863,24068,24071,24072}'),
  ('Note d_honoraires Lecture 01-02-03-2026 - 38 fiches - Christophe Fustini.pdf', 'facture', 2026, 3, '2026-03-28', '{24078,24081,24076,24087,24089,24093,24115,24120,24125,24127,24141,24148,24152,24158,24161,24172,24176,24182,24201,24216,24189,24248,24183,24336,24200,24339,24207,24245,24311,24208,24327,24318,24220,24237,24240,24246,24286,24243}'),
  ('Note d_honoraires Lecture 03-04-2026 - 38 fiches - Christophe Fustini.pdf', 'facture', 2026, 4, '2026-04-19', '{24256,24316,24312,24264,24259,24267,24188,24293,24315,24174,24234,24269,24357,24296,24210,24295,24236,24290,24277,24355,24268,24367,24359,24377,24371,24382,24338,24383,24385,24387,24390,24388,24394,24395,24337,24400,24372,24404}'),
  ('Note d_honoraires Lecture 07-08-09-10 2026 - 40 fiches - Christophe Fustini 2.doc', 'facture', 2026, 11, null, '{}'),
  ('Note d_honoraires Lecture 10-11-2026 - 40 fiches - Christophe Fustini.doc', 'facture', 2026, 12, '2026-12-11', '{24585,24533,24546,24522,24495,24531,24528,24564,24550,24580,24612,24566,24618,24616,24619,24574,24568,24621,24548,24601,24628,24630,24639,24590,24646,24652,24655,24664,24675,24683,24634,24582,24573,24557,24571,24508,24567,24598}'),
  ('Virt C Fustini juin24.pdf', 'virement', 2024, 6, null, '{}'),
  ('Virt CFustini Nov 24.pdf', 'virement', 2024, 11, null, '{}'),
  ('Virt C Fustini Jan25.pdf', 'virement', 2025, 1, null, '{}'),
  ('Virt CFustini Av25.pdf', 'virement', 2025, 4, null, '{}'),
  ('virt C.Fustini juil25.pdf', 'virement', 2025, 7, null, '{}'),
  ('virt CFustini Nov25.pdf', 'virement', 2025, 11, null, '{}'),
  ('virt C Fustini janv26.pdf', 'virement', 2026, 1, null, '{}'),
  ('Virt CFustini mars26.pdf', 'virement', 2026, 3, null, '{}'),
  ('virt CFustini Av26.pdf', 'virement', 2026, 4, null, '{}'),
  ('I_AvisDOperation_PDF.pdf', 'virement', 2026, 12, null, '{}'),
  ('RIB Christophe Fustini.pdf', 'rib', null, null, null, '{}');
-- « _ » : l'apostrophe du nom de fichier peut être droite ou courbe.
update public.anciennes_factures_lecteurs a
set lecteur = 'Christophe Fustini', nature = r.nature, annee = r.annee, mois = r.mois,
    reader_id = (select id from public.profiles where legacy_user_id = 9993)
from rangement r where normalize(a.fichier_nom, NFC) like r.fichier_nom and a.lecteur is null;
update public.legacy_reading_reports l set payee_le = r.payee, ancienne_facture_id = a.id
from rangement r join public.anciennes_factures_lecteurs a
  on normalize(a.fichier_nom, NFC) like r.fichier_nom and a.lecteur = 'Christophe Fustini'
where l.legacy_review_id = any (r.fiches) and l.reader_legacy_id = 9993
  and l.invoice_id is null and l.payee_le is null;
commit;
