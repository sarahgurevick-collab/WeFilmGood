-- Le dépôt de StoryPitch est ouvert à tous les projets lus sur WFG 1 : ceux
-- qui ont une fiche de lecture héritée (legacy_reading_reports), rendue ou
-- encore en cours. Leur lecture a été payée sur l'ancienne plateforme, mais le
-- site ne connaît que les lectures payées sur WFG 2 : leurs auteurs non
-- adhérents ne pouvaient ni déposer ni remplacer leur StoryPitch (cas
-- d'Alexandra Mignien, « Les terres fertiles »). Même table que le bouton
-- « Admin : ouvrir le dépôt de StoryPitch à ce projet » (0295), qui permet
-- de retirer l'accès projet par projet — Sarah, 27/12/2026 : « Ouvre le dépôt
-- à tous les projets lus sur WFG 1 ».
insert into public.storypitch_autorises (project_id)
select distinct r.project_id
from public.legacy_reading_reports r
on conflict (project_id) do nothing;
