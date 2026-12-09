-- CinéMatch, « Si j'étais un sens… » : « Sens de l'intuition » entre dans la
-- liste (Sarah, 09/12/2026 : « rajouter "Sens de l'intuition" »), rangé après
-- « Sens de l'équilibre ». Les membres qui avaient écrit « intuition » dans
-- le champ libre sont rattachés à ce nouveau choix.
update public.personality_options set position = position + 1
 where question_key = 'sens' and option_slug in ('toucher', 'vue');
insert into public.personality_options (question_key, option_slug, label_fr, position)
values ('sens', 'intuition', 'Sens de l''intuition', 5);
update public.profiles
   set personality_answers = jsonb_set(personality_answers, '{sens}', '"intuition"')
 where personality_answers->>'sens' = 'autre:intuition';
