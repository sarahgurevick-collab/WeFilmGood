-- =====================================================================
-- CinéMatch : le verrou des réponses se pose à la fermeture (06/12/2026,
-- Sarah : « Oui, à la fermeture »).
--
-- Jusqu'ici, les réponses se verrouillaient dès que 12 étaient
-- enregistrées. Dans « Mon profil », le tambour enregistre chaque réponse
-- au passage : un mauvais choix à la 13e question aurait été verrouillé
-- aussitôt. Désormais le verrou se pose quand on referme la ligne CinéMatch
-- ou qu'on quitte la page (et, sur la page du Menu, à l'envoi du
-- formulaire), toujours à partir de 12 réponses.
--
-- personality_locked_at : posée au verrouillage. Verrouillé = posée, et
-- pas de déverrouillage de l'administration (personality_unlocked_at).
-- Les membres déjà à 12 réponses ou plus restent verrouillés.
-- =====================================================================

alter table public.profiles
  add column if not exists personality_locked_at timestamptz;

comment on column public.profiles.personality_locked_at is
  'Posée quand le membre referme le CinéMatch (ou quitte la page) avec au moins 12 réponses : les réponses données ne se changent plus, sauf déverrouillage de l''administration (personality_unlocked_at).';

update public.profiles
set personality_locked_at = now()
where personality_locked_at is null
  and personality_unlocked_at is null
  and personality_answers is not null
  and jsonb_typeof(personality_answers) = 'object'
  and (select count(*) from jsonb_object_keys(personality_answers)) >= 12;
