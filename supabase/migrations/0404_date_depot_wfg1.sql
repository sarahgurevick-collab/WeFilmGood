-- La date de dépôt sur WFG 1, gardée sur la fiche (11/12/2026, Sarah : « Je
-- trouve vraiment dommage que […] n'ait pas gardé les dates de dépôt de WFG 1.
-- Elles y sont pourtant »). La reprise avait daté toutes les fiches de 2026.
--
-- Source : la colonne `date` de wfg1_final.projects (copie de l'ancienne base
-- du 14/11/2026), heure de Paris. Vérifié le 11/12 : c'est la date du dernier
-- dépôt du projet sur WFG 1 — avant la première lecture pour 4 098 projets lus
-- sur 4 936 ; pour les 838 autres, presque tous relus plusieurs fois (741),
-- c'est un nouveau dépôt, souvent à la seconde même d'un paiement (403).
-- 5 595 fiches sur 5 603 ont une date ; rien avant mars 2017.
--
-- Rien d'autre n'est touché ; la colonne reste vide pour les fiches de WFG 2.

alter table public.projects add column if not exists depose_wfg1_le timestamptz;

comment on column public.projects.depose_wfg1_le is
  'Date du dernier dépôt du projet sur WFG 1 (wfg1_final.projects.date), heure de Paris. Vide pour les fiches créées sur WFG 2.';

update public.projects p
   set depose_wfg1_le = (w.date::timestamp at time zone 'Europe/Paris')
  from wfg1_final.projects w
 where p.legacy_id is not null
   and w.project_id::text = p.legacy_id
   and w.date ~ '^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$'
   and w.date not like '0000%'
   and p.depose_wfg1_le is null;

notify pgrst, 'reload schema';
