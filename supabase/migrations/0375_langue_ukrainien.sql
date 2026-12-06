-- L'ukrainien rejoint les langues parlées (06/12/2026, Sarah : « peux-tu
-- ajouter la langue Ukrainien »). Il se déroule sous « Une autre langue… »
-- dans « Mon profil ».

insert into public.languages (code, label_fr, label_en, position)
values ('uk', 'Ukrainien', 'Ukrainian', 14)
on conflict (code) do nothing;
