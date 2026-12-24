-- Le logo WeFilmGood sous le message d'un mailing (24/12/2026, Sarah, pour
-- l'email aux auteurs de 2026 : « Reprends la signature Sarah et Nicolas et
-- le logo », comme dans la relance des talents d'équipe du 20/12). Une case
-- par mailing : l'éditeur du message ne sait pas garder une image.

alter table public.mailings add column if not exists avec_logo boolean not null default false;

comment on column public.mailings.avec_logo is
  'Le logo WeFilmGood (label-wfg.png, lien vers le site) sous le message et le bouton.';

notify pgrst, 'reload schema';
