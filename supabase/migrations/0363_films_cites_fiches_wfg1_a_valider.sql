-- Films cités dans les fiches de WFG 1 encore à valider (03/12/2026, Sarah :
-- « Get Out », cité par le lecteur de « Syndrome méditerranéen », n'était pas
-- proposé dans « Films à voir » ; elle en a conclu qu'il manquait à la base).
--
-- Le repérage automatique (scripts/reperer-films-cites.py, 02/12) ne lisait
-- que les fiches écrites sur WFG 2. Les fiches reprises de WFG 1 et pas
-- encore validées (en cours ou à valider) sont maintenant lues aussi, une
-- seule fois : cette colonne note le passage, comme sur reading_reports.
alter table public.legacy_reading_reports
  add column if not exists films_reperes_le timestamptz;
