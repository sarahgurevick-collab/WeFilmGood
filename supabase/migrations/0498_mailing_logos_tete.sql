-- Les logos des festivals en tête d'un mailing (24/12/2026, Sarah, pour
-- l'annonce des sélections : « ajouter un logo Clermont et PCDV en début
-- d'email »). Ce sont les logos de la page Appels à projets (appels.ts) :
-- une case par festival, la colonne garde le chemin de chaque logo coché.

alter table public.mailings add column if not exists logos_tete text[] not null default '{}';

comment on column public.mailings.logos_tete is
  'Chemins des logos de festivals (public/festivals/…) posés côte à côte au-dessus du message.';

notify pgrst, 'reload schema';
