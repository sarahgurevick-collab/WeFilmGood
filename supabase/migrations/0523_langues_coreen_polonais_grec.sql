-- Le coréen, le polonais et le grec rejoignent les langues parlées
-- (31/12/2026, Sarah : « Ajouter Coréen, Polonais et Grec »). Ils se
-- déroulent sous « Une autre langue… » dans « Mon profil ».

insert into public.languages (code, label_fr, label_en, position)
values ('ko', 'Coréen', 'Korean', 15),
       ('pl', 'Polonais', 'Polish', 16),
       ('el', 'Grec', 'Greek', 17)
on conflict (code) do nothing;
